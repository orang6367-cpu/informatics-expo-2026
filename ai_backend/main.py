"""Backend AI/IPFS. No predictions are invented without a trained model.
Only authenticated Supabase admins can access write and AI endpoints.
Run: uvicorn main:app --reload --port 8000
"""
import io
import os
import json
from pathlib import Path
from fastapi import FastAPI, UploadFile, File, Form, Depends, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from dotenv import load_dotenv
import httpx
from PIL import Image
load_dotenv()
app=FastAPI(title='Informatics Expo AI and IPFS backend',version='0.1.0')
# Allow only explicitly listed frontend origins (comma-separated in .env).
# No wildcard origin is used because authenticated requests may include credentials.
allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        'ALLOW_ORIGIN',
        'http://127.0.0.1:5173,http://localhost:5173'
    ).split(',')
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=['GET', 'POST'],
    allow_headers=['Authorization', 'Content-Type'],
)
CATEGORIES=['Fotografi','Ilustrasi','Tipografi']
MODEL_PATH=Path(__file__).parent/'models'/'cnn.pt'
PILOT_MODEL_PATH=Path(__file__).parent/'models'/'experiments'/'cnn.pt'
# Set AI_MODEL_MODE=pilot ONLY for admin demonstration of the small-data pilot.
AI_MODEL_MODE=os.getenv('AI_MODEL_MODE','production').strip().lower()
MAX_MEDIA=5*1024*1024

async def require_admin(authorization:str=Header(default='')):
    jwt=authorization.removeprefix('Bearer ').strip()
    supa_url=os.getenv('SUPABASE_URL','')
    service=os.getenv('SUPABASE_SERVICE_ROLE_KEY','')
    anon=os.getenv('SUPABASE_ANON_KEY','')
    if not jwt or not supa_url or not service or not anon:
        raise HTTPException(401,'Login Supabase dan konfigurasi backend diperlukan.')
    async with httpx.AsyncClient(timeout=15) as client:
        resp=await client.get(f'{supa_url}/auth/v1/user',headers={'apikey':anon,'Authorization':f'Bearer {jwt}'})
        if resp.status_code!=200:raise HTTPException(401,'Sesi login Supabase tidak valid.')
        user=resp.json();uid=user.get('id','')
        resp=await client.get(f'{supa_url}/rest/v1/profiles',headers={'apikey':service,'Authorization':f'Bearer {service}'},params={'id':f'eq.{uid}','select':'role'})
        if resp.status_code!=200 or not resp.json() or resp.json()[0].get('role')!='admin':
            raise HTTPException(403,'Hanya admin terdaftar yang dapat mengakses layanan AI/IPFS.')
        return uid

async def load_image(file:UploadFile):
    if file.content_type not in ('image/png','image/jpeg','image/webp'):
        raise HTTPException(415,'Hanya PNG, JPG dan WEBP.')
    content=await file.read(MAX_MEDIA+1)
    if len(content)>MAX_MEDIA:raise HTTPException(413,'Gambar maksimal 5 MB.')
    try:
        img=Image.open(io.BytesIO(content));img.verify();
        img=Image.open(io.BytesIO(content)).convert('RGB')
        return content,img
    except Exception as ex:raise HTTPException(400,'File gambar tidak terbaca.') from ex

@app.get('/health')
def health():
    provider=os.getenv('LLM_PROVIDER','openai').strip().lower()
    llm_ok=(bool(os.getenv('OLLAMA_MODEL','qwen2.5:1.5b')) if provider=='ollama'
            else bool(os.getenv('OPENAI_API_KEY') and os.getenv('LLM_MODEL')))
    active_path=PILOT_MODEL_PATH if AI_MODEL_MODE=='pilot' else MODEL_PATH
    return {
        'ok': True,
        'cnn_model_available': active_path.exists(),
        'cnn_pilot_available': PILOT_MODEL_PATH.exists(),
        'cnn_model_mode': AI_MODEL_MODE,
        'llm_configured': llm_ok,
        'ipfs_configured': bool(os.getenv('PINATA_JWT')),
    }

@app.post('/api/classify')
async def classify(file:UploadFile=File(...),_uid:str=Depends(require_admin)):
    _content,img=await load_image(file)
    if AI_MODEL_MODE not in ('production','pilot'):
        raise HTTPException(503,'AI_MODEL_MODE harus production atau pilot.')
    is_pilot=(AI_MODEL_MODE=='pilot')
    selected_path=PILOT_MODEL_PATH if is_pilot else MODEL_PATH
    if not selected_path.exists():
        raise HTTPException(503,
            'Model CNN eksperimen belum dilatih.' if is_pilot else
            'Model CNN produksi belum tersedia; eksperimen awal tidak otomatis menjadi model produksi.')
    try:
        import torch
        from torchvision import transforms,models
        model=models.resnet18(weights=None)
        model.fc=torch.nn.Linear(model.fc.in_features,len(CATEGORIES))
        # The file is generated locally by our training script; never accept user-uploaded checkpoints.
        model.load_state_dict(torch.load(selected_path,map_location='cpu',weights_only=True))
        model.eval()
        transform=transforms.Compose([
            transforms.Resize((224,224)),
            transforms.ToTensor(),
            transforms.Normalize([0.485,0.456,0.406],[0.229,0.224,0.225]),
        ])
        with torch.inference_mode():
            probs=torch.softmax(model(transform(img).unsqueeze(0)),dim=1)[0].tolist()
        index=max(range(len(probs)),key=lambda i:probs[i])
        result={
            'category':CATEGORIES[index],
            'confidence':probs[index],
            'probabilities':dict(zip(CATEGORIES,probs)),
            'model':'resnet18-pilot-experimental' if is_pilot else 'resnet18-trained-by-team',
            'experimental':is_pilot,
        }
        if is_pilot:
            result['warning']='Prediksi eksperimen dari 31 gambar; wajib ditinjau admin dan bukan akurasi final.'
        return result
    except Exception as ex:
        raise HTTPException(500,f'Model tidak dapat dimuat: {ex}') from ex

class DraftRequest(BaseModel):
    facts:str=Field(min_length=10,max_length=3000)
    category:str=Field(min_length=1,max_length=100)


@app.post('/api/draft')
async def generate_draft(
    body: DraftRequest,
    _uid: str = Depends(require_admin)
):
    provider = os.getenv(
        'LLM_PROVIDER', 'openai'
    ).strip().lower()

    instructions = (
        "Kamu adalah asisten penyusun metadata pameran "
        "Informatics Expo 2026. "
        "Tulis deskripsi singkat dalam bahasa Indonesia "
        "berdasarkan HANYA fakta resmi yang diberikan. "
        "Jangan menambahkan informasi, asumsi, promosi, "
        "atau prediksi yang tidak tercantum dalam fakta. "
        "Jangan menyimpulkan lokasi acara dari nama institusi. "
        "Jangan mengarang tanggal, tempat, jumlah peserta, "
        "nama pembuat, manfaat, atau hasil kegiatan. "
        "Pertahankan status kegiatan sebagai konsep "
        "apabila faktanya menyebut konsep. "
        "Gunakan maksimal tiga kalimat deskripsi. "
        "Akhiri dengan kalimat persis: "
        "'Draf ini harus ditinjau administrator.'"
    )

    prompt = (
        f"Kategori final: {body.category}\n"
        f"Fakta resmi:\n{body.facts}"
    )

    # Pilihan 1: Ollama lokal
    if provider == 'ollama':
        model_name = os.getenv(
            'OLLAMA_MODEL', 'qwen2.5:1.5b'
        )

        try:
            async with httpx.AsyncClient(
                timeout=180.0
            ) as client:
                response = await client.post(
                    'http://127.0.0.1:11434/api/generate',
                    json={
                        'model': model_name,
                        'system': instructions,
                        'prompt': prompt,
                        'stream': False,
                        'options': {
                            'temperature': 0.3,
                            'num_ctx': 2048,
                            'num_predict': 200
                        }
                    }
                )

                response.raise_for_status()

                description = (
                    response.json().get('response') or ''
                ).strip()

                if not description:
                    raise HTTPException(
                        502,
                        'Ollama tidak menghasilkan deskripsi.'
                    )

                review_note = "Draf ini harus ditinjau administrator."

                if review_note not in description:
                    description = description + "\n\n" + review_note

                return {
                    'description': description,
                    'approved': False
                }

        except httpx.TimeoutException as ex:
            raise HTTPException(
                504,
                'Ollama terlalu lama merespons.'
            ) from ex

        except httpx.HTTPError as ex:
            raise HTTPException(
                502,
                'Gagal menghubungi Ollama lokal. '
                'Pastikan Ollama berjalan dan model tersedia.'
            ) from ex

    # Pilihan 2: OpenAI (opsional)
    if provider == 'openai':
        key = os.getenv('OPENAI_API_KEY')
        model_name = os.getenv('LLM_MODEL')

        if not key or not model_name:
            raise HTTPException(
                503,
                'OpenAI API belum dikonfigurasi.'
            )

        from openai import AsyncOpenAI
        client = AsyncOpenAI(api_key=key)

        try:
            resp = await client.responses.create(
                model=model_name,
                instructions=instructions,
                input=prompt
            )

            return {
                'description': resp.output_text,
                'approved': False
            }

        except Exception as ex:
            raise HTTPException(
                502,
                f'LLM tidak merespons: {ex}'
            ) from ex

    raise HTTPException(
        503,
        'LLM_PROVIDER tidak dikenali.'
    )


@app.post('/api/publish')
async def publish(file:UploadFile=File(...),category:str=Form(...),description:str=Form(...),license_info:str=Form(...),source_facts:str=Form(''),ai_assisted:bool=Form(False),_uid:str=Depends(require_admin)):
    content,_img=await load_image(file)
    if category not in CATEGORIES or not description.strip() or not license_info.strip():raise HTTPException(400,'Kategori final, deskripsi dan izin media harus diisi dan disetujui admin.')
    pinata=os.getenv('PINATA_JWT')
    if not pinata:raise HTTPException(503,'PINATA_JWT belum dikonfigurasi pada backend.')
    headers={'Authorization':f'Bearer {pinata}'}
    async with httpx.AsyncClient(timeout=60) as client:
        # Legacy Pinning API; verify entitlement and account endpoint in Pinata dashboard.
        response=await client.post('https://api.pinata.cloud/pinning/pinFileToIPFS',headers=headers,files={'file':(file.filename or 'media.png',content,file.content_type)},data={'pinataMetadata':json.dumps({'name':'informatics-expo-2026-media'})})
        if response.status_code>=300:raise HTTPException(502,f'IPFS media pinning gagal ({response.status_code}): {response.text[:250]}')
        media_cid=response.json().get('IpfsHash')
        if not media_cid:raise HTTPException(502,'CID gambar tidak ditemukan dalam respons IPFS.')
        metadata={'name':'Informatics Expo 2026 NFT Ticket Media','description':description,'image':f'ipfs://{media_cid}', 'attributes':[{'trait_type':'Category','value':category}], 'license':license_info, 'source_facts':source_facts, 'ai_assisted':ai_assisted,'metadata_version':1,'human_reviewed':True}
        response=await client.post('https://api.pinata.cloud/pinning/pinJSONToIPFS',headers={**headers,'Content-Type':'application/json'},json={'pinataMetadata':{'name':'informatics-expo-2026-metadata'},'pinataContent':metadata})
        if response.status_code>=300:raise HTTPException(502,f'IPFS metadata pinning gagal ({response.status_code}): {response.text[:250]}')
        metadata_cid=response.json().get('IpfsHash')
        if not metadata_cid:raise HTTPException(502,'CID metadata tidak ditemukan.')
        return {'media_cid':media_cid,'metadata_cid':metadata_cid,'token_uri':f'ipfs://{metadata_cid}','metadata_version':1}

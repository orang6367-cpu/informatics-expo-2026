import { BrowserProvider, JsonRpcProvider, Contract, Interface, isAddress, verifyMessage, id as keccakId } from 'ethers';
import { createEVMClient } from '@metamask/connect-evm';
import abi from '../contracts/TicketNFT.abi.json';
import { config, toText } from './config.js';

// Optional: define VITE_SEPOLIA_RPC_URL and VITE_MAINNET_RPC_URL in frontend/.env.local.
// Public RPCs below are test fallbacks, not a recommended high-traffic production setup.
const SEPOLIA_RPC = import.meta.env.VITE_SEPOLIA_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com';
const MAINNET_RPC = import.meta.env.VITE_MAINNET_RPC_URL || 'https://ethereum-rpc.publicnode.com';
let metaMaskClientPromise;

function getMetaMaskClient() {
  if (!metaMaskClientPromise) {
    metaMaskClientPromise = createEVMClient({
      dapp: {
        name: 'Informatics Expo 2026',
        url: window.location.origin,
      },
      api: {
        supportedNetworks: {
          '0x1': MAINNET_RPC,
          '0xaa36a7': SEPOLIA_RPC,
        },
      },
    }).catch((error) => {
      metaMaskClientPromise = undefined;
      throw error;
    });
  }
  return metaMaskClientPromise;
}

export const abiReady = Array.isArray(abi) && abi.length > 0;
export function available(name) {
  return abiReady && abi.some(x => x.type === 'function' && x.name === name);
}
export function method(name) {
  const choices = abi.filter(x => x.type === 'function' && x.name === name);
  if (choices.length !== 1) throw new Error(`ABI untuk ${name} tidak tersedia atau memiliki overload. Pilih fungsi yang tepat melalui ABI.`);
  return choices[0];
}

export async function connectWallet() {
  let eip1193 = window.ethereum;
  if (eip1193) {
    // MetaMask in desktop browsers or MetaMask's in-app browser.
    await eip1193.request({ method: 'eth_requestAccounts', params: [] });
  } else {
    // Safari and other mobile browsers without an injected wallet.
    const client = await getMetaMaskClient();
    await client.connect({ chainIds: ['0xaa36a7'] });
    eip1193 = client.getProvider();
    if (!eip1193) throw new Error('Provider MetaMask Connect tidak tersedia.');
  }

  const provider = new BrowserProvider(eip1193);
  const net = await provider.getNetwork();
  if (Number(net.chainId) !== config.chainId) {
    throw new Error('Silakan pilih jaringan Sepolia di MetaMask, lalu hubungkan kembali.');
  }
  const signer = await provider.getSigner();
  return { provider, signer, address: await signer.getAddress() };
}

export async function signMessageAsWallet(message, expectedAddress = null) {
  if (typeof message !== 'string' || !message.trim()) throw new Error('Pesan tanda tangan kosong.');
  const { signer, address } = await connectWallet();
  if (expectedAddress && address.toLowerCase() !== expectedAddress.toLowerCase()) {
    throw new Error('Akun MetaMask bukan wallet yang diminta untuk menandatangani pesan.');
  }
  const signature = await signer.signMessage(message);
  return { address, signature };
}

export async function switchSepolia() {
  try {
    if (window.ethereum) {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: '0xaa36a7' }],
      });
    } else {
      const client = await getMetaMaskClient();
      await client.switchChain({ chainId: '0xaa36a7' });
    }
  } catch (err) {
    if (err?.code === 4902) {
      throw new Error('Tambahkan jaringan Ethereum Sepolia di MetaMask terlebih dahulu.');
    }
    throw err;
  }
}

export async function contractWithSigner() {
  if (!abiReady) throw new Error('ABI kosong. Salin artifacts/contracts/TicketNFT.sol/TicketNFT.json → field abi ke src/contracts/TicketNFT.abi.json.');
  if (!isAddress(config.contractAddress)) throw new Error('Alamat kontrak tidak valid.');
  const wallet = await connectWallet();
  return { contract: new Contract(config.contractAddress, abi, wallet.signer), ...wallet };
}

export async function contractWithProvider() {
  if (!abiReady) throw new Error('ABI smart contract belum dipasang.');
  // Reading public chain data does not require access to a user's wallet.
  // On Safari, use an HTTPS read-only RPC instead of relying on window.ethereum.
  const provider = window.ethereum
    ? new BrowserProvider(window.ethereum)
    : new JsonRpcProvider(SEPOLIA_RPC);
  const net = await provider.getNetwork();
  if (Number(net.chainId) !== config.chainId) throw new Error('Jaringan harus Sepolia.');
  return new Contract(config.contractAddress, abi, provider);
}

export function coerce(type, value) {
  if (type.endsWith('[]')) return JSON.parse(value);
  if (/^u?int/.test(type)) {
    if (!/^\d+$/.test(String(value).trim())) throw new Error('Nilai angka harus berupa bilangan bulat.');
    return BigInt(value);
  }
  if (type === 'bool') return value === true || value === 'true';
  if (type === 'address' && !isAddress(value)) throw new Error('Alamat Ethereum tidak valid.');
  return value;
}
export function parseArguments(name, values) {
  const fragment = method(name);
  return fragment.inputs.map((input, i) => coerce(input.type, values[i]));
}
export async function callRead(name, values = []) {
  const contract = await contractWithProvider();
  const fn = method(name);
  if (fn.stateMutability !== 'view' && fn.stateMutability !== 'pure') throw new Error(`${name} bukan fungsi baca.`);
  return await contract.getFunction(name)(...parseArguments(name, values));
}
export async function callWrite(name, values = []) {
  const { contract, address } = await contractWithSigner();
  const fn = method(name);
  if (['view', 'pure'].includes(fn.stateMutability)) throw new Error(`${name} bukan transaksi.`);
  const tx = await contract.getFunction(name)(...parseArguments(name, values));
  const receipt = await tx.wait();
  if (!receipt || Number(receipt.status) !== 1) throw new Error('Transaksi tidak berhasil.');
  return { hash: tx.hash, receipt, address };
}
export async function getAdmin() {
  for (const key of ['owner', 'admin', 'organizer']) {
    if (available(key) && method(key).inputs.length === 0) {
      try { return String(await callRead(key)).toLowerCase(); } catch {}
    }
  }
  return '';
}
export async function isVerifier(address) {
  for (const key of ['verifiers', 'isVerifier']) {
    if (available(key)) {
      try { return Boolean(await callRead(key, [address])); } catch {}
    }
  }
  return false;
}
export async function readTicket(tokenId) {
  if (!/^\d+$/.test(String(tokenId))) throw new Error('Token ID harus angka positif.');
  const t = { tokenId: String(tokenId), owner: null, used: null, raw: null };
  try {
    if (available('ownerOf')) t.owner = String(await callRead('ownerOf', [tokenId]));
  } catch (e) {
    throw new Error('Token ID tidak ditemukan pada kontrak ERC-721.');
  }
  if (available('getTicketStatus')) {
    const data = await callRead('getTicketStatus', [tokenId]);
    t.raw = toText(data);
    const output = method('getTicketStatus').outputs || [];
    for (let i = 0; i < output.length; i++) {
      const key = (output[i].name || '').toLowerCase();
      if (key === 'used' || key === 'isused' || key === 'checkedin') t.used = Boolean(data[i]);
      if (key === 'ticketowner' && !t.owner) t.owner = String(data[i]);
    }
    if (data && typeof data === 'object') {
      if (typeof data.used === 'boolean') t.used = data.used;
      if (typeof data.isUsed === 'boolean') t.used = data.isUsed;
    }
  }
  return t;
}
export { verifyMessage };
export function mintedTokenFromReceipt(receipt) {
  if (!receipt?.logs?.length || !abiReady) return null;
  const iface = new Interface(abi);
  const transferTopic = keccakId('Transfer(address,address,uint256)').toLowerCase();
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== config.contractAddress.toLowerCase()) continue;
    try {
      const parsed = iface.parseLog(log);
      if (parsed?.name === 'TicketMinted' || parsed?.name === 'Transfer') {
        const token = parsed.args?.tokenId ?? parsed.args?.[2] ?? parsed.args?.[1];
        if (typeof token === 'bigint' || typeof token === 'number') return token.toString();
      }
    } catch {}
    // ERC-721 Transfer from zero address can be identified without event ABI.
    if (log.topics?.[0]?.toLowerCase() === transferTopic && log.topics.length === 4 && /^0x0{64}$/i.test(log.topics[1])) {
      return BigInt(log.topics[3]).toString();
    }
  }
  return null;
}

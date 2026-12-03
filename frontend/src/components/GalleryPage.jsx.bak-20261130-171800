
import { useEffect, useMemo, useState } from 'react';
import './GalleryPage.css';

const CATEGORIES = ['Semua', 'Ilustrasi', 'Fotografi', 'Tipografi'];
const BUCKET = 'karya-pameran';

export default function GalleryPage({ supabase, preview = false }) {
  const [artworks, setArtworks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('Semua');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [signedUrls, setSignedUrls] = useState({});
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError('');

      try {
        if (!supabase) {
          throw new Error('Klien Supabase belum diberikan ke GalleryPage.');
        }

        // Galeri publik hanya membaca karya yang sudah dipublikasikan.
        let query = supabase
          .from('artworks')
          .select('id,title,artist_name,category,description,storage_path,media_metadata_id,license_info')
          .order('title', { ascending: true });

        if (!preview) {
          query = query.eq('is_published', true);
        }

        const { data, error: queryError } = await query;

        if (queryError) throw queryError;

        let signedMap = {};

        if (preview && data?.some(work => work.storage_path && !String(work.storage_path).startsWith('ipfs://'))) {
          // Signed URL berlaku selama 5 menit.
          const paths = [...new Set(data
            .map((work) => work.storage_path)
            // Media dari IPFS bersifat publik, tidak memerlukan signed URL privat.
            .filter((path) => path && !String(path).startsWith('ipfs://')))];

          const { data: signed, error: signError } =
            await supabase.storage
              .from(BUCKET)
              .createSignedUrls(paths, 300);

          if (signError) throw signError;

          const failures =
            signed?.filter((item) => item.error || !item.signedUrl) ?? [];

          if (failures.length) {
            throw new Error(
              `Gagal membuka ${failures.length} gambar privat. Periksa izin Storage dan akun Administrator.`
            );
          }

          signedMap = Object.fromEntries(
            (signed ?? []).map((item, index) => [
              paths[index],
              item.signedUrl
            ])
          );
        }

        if (active) {
          setSignedUrls(signedMap);
          setArtworks(data ?? []);
        }
      } catch (err) {
        if (active) {
          setError(err?.message || 'Gagal memuat katalog karya.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    return () => {
      active = false;
    };
  }, [supabase, preview, refreshKey]);

  useEffect(() => {
    if (!selected) return;

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSelected(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selected]);

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('id-ID');

    return artworks.filter((work) => {
      const matchesCategory =
        category === 'Semua' || work.category === category;

      const content =
        `${work.title ?? ''} ${work.artist_name ?? ''} ${work.description ?? ''}`
          .toLocaleLowerCase('id-ID');

      return matchesCategory && (!term || content.includes(term));
    });
  }, [artworks, search, category]);

  function imageUrl(path) {
    if (!path || !supabase) return '';
    // Karya AI yang telah disetujui disimpan sebagai ipfs://CID pada artworks.
    // CID diverifikasi melalui fungsi publish_ai_gallery pada database.
    if (String(path).startsWith('ipfs://')) {
      const cid = String(path).slice('ipfs://'.length);
      if (!/^(Qm[1-9A-HJ-NP-Za-km-z]{44}|b[a-z2-7]{20,})$/.test(cid)) return '';
      return `https://gateway.pinata.cloud/ipfs/${cid}`;
    }
    // Gambar Supabase Storage lama tetap menggunakan signed URL khusus admin.
    if (preview) return signedUrls[path] ?? '';
    return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  }

  return (
    <main className="expo-gallery">
      <header className="expo-gallery__header">
        <span className="expo-gallery__eyebrow">
          INFORMATICS EXPO 2026 / PAMERAN DIGITAL
        </span>

        <h1 style={{ color: '#fff6e3' }}>
          {preview ? 'Pratinjau Galeri' : 'Galeri Pameran'}
        </h1>

        <p>
          {preview
            ? 'Hanya Administrator. Karya ini belum disetujui untuk publikasi.'
            : 'Jelajahi karya ilustrasi, fotografi, dan tipografi dari peserta pameran.'}
        </p>
      </header>

      {preview && (
        <section
          className="expo-gallery__private-warning"
          role="note"
        >
          <span>
            <strong>PRATINJAU TERTUTUP</strong> — Bucket private,
            tautan gambar berlaku 5 menit. Jangan bagikan tautan
            atau screenshot karya tanpa izin.
          </span>

          <button
            type="button"
            onClick={() => setRefreshKey((x) => x + 1)}
          >
            Perbarui gambar
          </button>
        </section>
      )}

      <section
        className="expo-gallery__tools"
        aria-label="Filter galeri"
      >
        <div
          className="expo-gallery__filters"
          role="group"
          aria-label="Kategori karya"
        >
          {CATEGORIES.map((item) => (
            <button
              key={item}
              type="button"
              className={`expo-gallery__filter ${
                category === item ? 'is-active' : ''
              }`}
              onClick={() => setCategory(item)}
              aria-pressed={category === item}
            >
              {item}
            </button>
          ))}
        </div>

        <label className="expo-gallery__search-label">
          <span className="expo-gallery__sr-only">
            Cari karya atau pembuat
          </span>

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul atau pembuat karya..."
          />
        </label>
      </section>

      {loading ? (
        <p className="expo-gallery__notice" role="status">
          Memuat karya pameran...
        </p>
      ) : error ? (
        <p className="expo-gallery__notice is-error" role="alert">
          {error}
        </p>
      ) : (
        <>
          <p
            className="expo-gallery__count"
            aria-live="polite"
          >
            {filtered.length} karya ditampilkan
          </p>

          {filtered.length === 0 ? (
            <div className="expo-gallery__notice">
              {artworks.length === 0
                ? (
                    preview
                      ? 'Tidak ada karya yang boleh dibaca akun ini.'
                      : 'Galeri sedang dipersiapkan. Belum ada karya yang dipublikasikan.'
                  )
                : 'Tidak ada karya yang cocok dengan pencarian atau kategori ini.'}
            </div>
          ) : (
            <div className="expo-gallery__grid">
              {filtered.map((work) => (
                <button
                  className="expo-gallery__card"
                  type="button"
                  key={work.id}
                  onClick={() => setSelected(work)}
                  aria-label={`Lihat detail karya ${work.title}`}
                >
                  <div className="expo-gallery__media">
                    <span className="expo-gallery__fallback">
                      Gambar belum tersedia
                    </span>

                    {imageUrl(work.storage_path) && (
                      <img
                        key={imageUrl(work.storage_path)}
                        src={imageUrl(work.storage_path)}
                        alt={work.title}
                        loading="lazy"
                        onError={(event) => {
                          event.currentTarget.style.display = 'none';
                        }}
                      />
                    )}
                  </div>

                  <div className="expo-gallery__card-info">
                    <span className="expo-gallery__tag">
                      {work.category}
                    </span>

                    <h2>{work.title}</h2>

                    <p>
                      {work.artist_name ||
                        'Nama pembuat belum dicantumkan'}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {selected && (
        <div
          className="expo-gallery__overlay"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setSelected(null);
            }
          }}
        >
          <section
            className="expo-gallery__dialog"
            role="dialog"
            aria-modal="true"
            aria-label={`Detail ${selected.title}`}
          >
            <button
              className="expo-gallery__close"
              type="button"
              onClick={() => setSelected(null)}
              aria-label="Tutup detail"
            >
              ×
            </button>

            <div className="expo-gallery__dialog-image">
              <span className="expo-gallery__fallback">
                Gambar belum tersedia
              </span>

              {imageUrl(selected.storage_path) && (
                <img
                  key={imageUrl(selected.storage_path)}
                  src={imageUrl(selected.storage_path)}
                  alt={selected.title}
                  onError={(event) => {
                    event.currentTarget.style.display = 'none';
                  }}
                />
              )}
            </div>

            <div className="expo-gallery__dialog-info">
              <span className="expo-gallery__tag">
                {selected.category}
              </span>

              <h2>{selected.title}</h2>

              <p>
                <strong>Pembuat:</strong>{' '}
                {selected.artist_name || 'Belum dicantumkan'}
              </p>

              <p>
                {selected.description ||
                  'Deskripsi karya belum tersedia.'}
              </p>
              {selected.license_info && <p><strong>Sumber dan izin:</strong> {selected.license_info}</p>}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

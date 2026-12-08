/* Pola yang WAJIB gagal di design:check. Berkas ini sengaja salah. */

export function Pelanggaran() {
    return (
        <div>
            <div className="bg-ob-card dark:bg-ob-inner">dark</div>
            <div className="text-zinc-500 hover:bg-blue-600/20">palet</div>
            <div className="bg-white text-black">putih-hitam</div>
            <div className="bg-[#ff0000] text-[rgb(0,0,0)]">hex-kelas</div>
            <div style={{ background: '#eff6ff' }}>hex-style</div>
            <div className="rounded-md rounded-t-[10px]">radius</div>
            <select />
            <input type="date" />
            <input type="file" />
            <input type="color" />
            <input type="range" />
            <input type="checkbox" />
            <input type="radio" />
            <input type="text" />
            <textarea />
            <button>Simpan</button>
            <hr />
            <table />
            <label>Nama</label>
            <span title="Keterangan">i</span>
        </div>
    );
}

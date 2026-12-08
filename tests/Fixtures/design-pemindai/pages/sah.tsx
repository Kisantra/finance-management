/* Pemakaian yang SAH: tidak boleh memicu galat apa pun. */

export function Sah() {
    return (
        <div className="rounded-3xl rounded-2xl rounded-xl rounded-lg rounded-full rounded-t-xl rounded bg-ob-card text-ob-ink">
            <span className="bg-ob-act-fill text-white">Primer</span>
            <div className="bg-black/60 shadow-xl shadow-black/20">overlay</div>
            <input type="hidden" name="x" />
            {/* desain-abaikan: contoh pengecualian sah satu baris */}
            <button className="dark:bg-ob-inner">dikecualikan</button>
            <input type="file" /> {/* desain-abaikan: contoh pengecualian ekor baris */}
        </div>
    );
}

/* components/ui boleh memakai elemen mentah (di sini primitifnya dibuat), tetapi token tetap berlaku. */

export function Primitif() {
    return (
        <div>
            <button className="rounded-full bg-ob-act-fill text-white">Tombol</button>
            <select />
            <input type="date" />
            <table />
            <div className="rounded-md">tetap dilarang di ui</div>
        </div>
    );
}

// Hanya diimpor oleh QuickAddCategoryDialog dalam build playground.
let lastId = 2;

export async function createCategory(_path: string, options: RequestInit) {
    const { label, parent_id = null } = JSON.parse(String(options.body));
    return Response.json({ id: ++lastId, label, parent_id });
}

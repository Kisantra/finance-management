import type { ComponentType } from 'react';
import index from '../../../docs/design-system/README.md?raw';
import * as data from './data';
import * as overlays from './overlays';

type Example = { default: ComponentType; card: { group: string } };
const examples = import.meta.glob<Example>('../previews/*.tsx', { eager: true });
const docs = import.meta.glob<string>('../../../docs/design-system/komponen/*.md', {
    eager: true, query: '?raw', import: 'default',
});
const interactive: Record<string, ComponentType> = { ...data, ...overlays };

function cells(line: string) {
    return line.split(/(?<!\\)\|/).slice(1, -1).map(value =>
        value.trim().replace(/\\\|/g, '|').replace(/`|\*\*/g, ''),
    );
}

function snippet(section = '') {
    return section.match(/```(?:tsx?|jsx?)\n([\s\S]*?)```/)?.[1].trim() ?? '';
}

function properties(section = '') {
    const blocks = section.split(/\n\s*\n/);
    return blocks.flatMap((block, i) => {
        if (!block.startsWith('|')) return [];
        const [header, , ...body] = block.split('\n').map(cells);
        const rows = body.filter(row => row.length === header.length).map(row => {
            const [name, type, initial, meaning] = row;
            if (header[0] === 'Prop') return { name, type, initial, meaning };
            if (header[3] === 'Kelas bawaan') return { name, type: initial, initial: meaning, meaning: type };
            return { name, type: initial ? type : '', initial: '', meaning: initial || type };
        });
        const label = blocks[i - 1]?.split('\n').pop() ?? '';
        const title = label.match(/^`([^`]+)`/)?.[1] ?? label.split(/[(:]/)[0].replace(/`|\*\*/g, '').trim();
        return [{ title: header[0] === 'Prop' ? title : header[0], rows }];
    });
}

// Gunakan urutan dan nama dari indeks dokumentasi, tanpa menyisipkan HTML dari Markdown.
export const catalog = index.split('\n').flatMap(line => {
    const slug = line.match(/\]\(komponen\/([\w-]+)\.md\)/)?.[1];
    if (!slug || !line.startsWith('|')) return [];
    const [id, path, description] = cells(line);
    const demo = examples['../previews/' + id + '.tsx'];
    const doc = docs['../../../docs/design-system/komponen/' + slug + '.md']?.replace(/\r/g, '');
    if (!demo || !doc) return [];
    const sections = doc.split(/^## /m);
    const tables = properties(sections.find(s => s.startsWith('Props')));
    const code = [snippet(sections.find(s => s.startsWith('Impor'))), snippet(sections.find(s => s.startsWith('Contoh')))]
        .filter(Boolean).join('\n\n');
    return [{
        id, path, description, code, tables, group: demo.card.group,
        Demo: interactive[id] ?? demo.default,
        simulated: ['BacaStruk', 'SaranKategori', 'TutorialButton'].includes(id),
    }];
});

export type Entry = (typeof catalog)[number];

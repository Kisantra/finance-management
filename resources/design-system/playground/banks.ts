export * from '../../js/lib/banks';

const logos = import.meta.glob<string>('../../../public/images/banks/*.svg', {
    eager: true,
    query: '?url',
    import: 'default',
});

export function bankLogoUrl({ slug }: { slug: string }): string {
    return logos[`../../../public/images/banks/${slug}.svg`] ?? '';
}

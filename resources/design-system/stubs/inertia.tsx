import * as React from 'react';

/* Stub @inertiajs/react untuk pratinjau Design System: tanpa server, tanpa navigasi. */
type LinkProps = React.AnchorHTMLAttributes<HTMLAnchorElement> &
    Partial<Record<'method' | 'as' | 'data' | 'preserveScroll' | 'preserveState' | 'replace' | 'only' | 'prefetch', unknown>>;
export const Link = React.forwardRef<HTMLAnchorElement, LinkProps>(
    function Link({ href, children, method: _m, as: _a, data: _d, preserveScroll: _p, preserveState: _s, replace: _r, only: _o, prefetch: _pf, ...rest }, ref) {
        return (
            <a ref={ref} href={href as string} onClick={(e) => e.preventDefault()} {...(rest as React.AnchorHTMLAttributes<HTMLAnchorElement>)}>
                {children}
            </a>
        );
    },
);

export function usePage() {
    return {
        url: '/',
        props: {
            auth: { user: { id: 1, name: 'Contoh Pengguna', email: 'contoh@example.test' }, permissions: [] as string[] },
            locale: 'id',
            flash: {},
        },
    };
}

export const router = {
    get() {},
    post() {},
    put() {},
    patch() {},
    delete() {},
    visit() {},
    reload() {},
    on: () => () => {},
};

export function Head() {
    return null;
}
export function useForm() {
    return { data: {}, setData() {}, post() {}, processing: false, errors: {}, reset() {} };
}

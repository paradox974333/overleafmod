// Type declarations for modules without TypeScript types

declare module 'latex.js' {
    export function parse(latex: string, options?: { generator?: any }): any;
    export class HtmlGenerator {
        constructor(options?: { hyphenate?: boolean });
    }
}

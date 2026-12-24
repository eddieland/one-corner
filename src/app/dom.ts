/** Small helpers for the page. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag)
    if (className !== '') {
        node.className = className
    }
    if (text !== '') {
        node.textContent = text
    }
    return node
}

/** Set text only when it differs, so an unchanged clock costs nothing. */
export function setText(node: HTMLElement, text: string): void {
    if (node.textContent !== text) {
        node.textContent = text
    }
}

/** "#rrggbb" for CSS. */
export function cssHex(hex: number): string {
    return `#${hex.toString(16).padStart(6, '0')}`
}

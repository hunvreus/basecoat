// MDX quotes inline scripts so braces are literal.
export const previewHtml = code => code.replace(/(<script\b[^>]*>)\{`([\s\S]*?)`\}(<\/script>)/gi, '$1$2$3');

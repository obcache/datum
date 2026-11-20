export function builderHtml(scriptUri: string, styleUri: string, cspSource: string, nonce: string): string {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${cspSource}; script-src 'nonce-${nonce}'; img-src ${cspSource}; font-src ${cspSource}; connect-src 'none'; base-uri 'none'; form-action 'none';">
<title>Datum Project Builder</title><link rel="stylesheet" href="${styleUri}"></head>
<body><div id="app"><p role="status">Loading Datum...</p></div><script nonce="${nonce}" src="${scriptUri}"></script></body></html>`;
}

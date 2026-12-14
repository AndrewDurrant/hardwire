import 'fake-indexeddb/auto'

// jsdom doesn't implement layout or media queries; give the app harmless stand-ins.
Element.prototype.scrollIntoView ??= function () {}
window.matchMedia ??= (query: string) =>
  ({
    matches: query.includes('pointer: fine'),
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  }) as MediaQueryList

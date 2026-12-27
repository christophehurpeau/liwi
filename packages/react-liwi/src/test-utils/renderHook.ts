import { act, createElement } from "react";
import { createRoot } from "react-dom/client";

interface FakeDocument extends EventTarget {
  hidden: boolean;
}

export interface RenderedHook<Props, Result> {
  getResult: () => Result;
  rerender: (props: Props) => Promise<void>;
  unmount: () => Promise<void>;
}

/** what react-dom reads to mount a component rendering nothing, without a DOM implementation */
const fakeDocument: FakeDocument = Object.assign(new EventTarget(), {
  nodeType: 9,
  hidden: false,
  defaultView: globalThis,
});

Object.assign(globalThis, {
  window: globalThis,
  document: fakeDocument,
  HTMLIFrameElement: class {},
  IS_REACT_ACT_ENVIRONMENT: true,
});

const createFakeContainer = (): Element =>
  Object.assign(new EventTarget(), {
    nodeType: 1,
    nodeName: "DIV",
    tagName: "DIV",
    namespaceURI: "http://www.w3.org/1999/xhtml",
    ownerDocument: fakeDocument,
    textContent: "",
  }) as unknown as Element;

/** `act` also flushes the promises settled meanwhile */
export const actAsync = (run: () => void): Promise<void> =>
  act(async () => {
    run();
    await Promise.resolve();
  });

export const setDocumentHidden = (hidden: boolean): Promise<void> =>
  actAsync(() => {
    fakeDocument.hidden = hidden;
    fakeDocument.dispatchEvent(new Event("visibilitychange"));
  });

export const renderHook = async <Props extends object, Result>(
  useHook: (props: Props) => Result,
  initialProps: Props,
): Promise<RenderedHook<Props, Result>> => {
  let result: Result;
  function HookHost(props: Props): null {
    result = useHook(props);
    return null;
  }

  const root = createRoot(createFakeContainer());
  const rerender = (props: Props): Promise<void> =>
    actAsync(() => {
      root.render(createElement(HookHost, props));
    });
  await rerender(initialProps);

  return {
    getResult: () => result,
    rerender,
    unmount: () =>
      actAsync(() => {
        root.unmount();
      }),
  };
};

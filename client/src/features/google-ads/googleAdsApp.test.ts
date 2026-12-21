import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import App from "../../App";

describe("composição da aplicação", () => {
  it("renderiza a página inicial com AppShell sob GoogleAdsProvider", () => {
    const previousLocation = Object.getOwnPropertyDescriptor(globalThis, "location");
    Object.defineProperty(globalThis, "location", {
      configurable: true,
      value: { pathname: "/", search: "" },
    });

    try {
      const markup = renderToString(createElement(App));
      expect(markup).toContain("Primal Ads Metrik");
      expect(markup).toContain("Importar Google Ads");
      expect(markup).toContain('aria-pressed="true">Marketing');
      expect(markup).toContain("Funil de Vendas");
      expect(markup).toContain("Funil de Distribuição");
    } finally {
      if (previousLocation) {
        Object.defineProperty(globalThis, "location", previousLocation);
      } else {
        Reflect.deleteProperty(globalThis, "location");
      }
    }
  });
});

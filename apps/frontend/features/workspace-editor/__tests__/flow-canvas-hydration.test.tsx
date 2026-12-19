import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render } from "@testing-library/react";

import FlowCanvas from "../components/FlowCanvas";

const flow = {
  id: "flow_1",
  name: "Test",
  channel: "multi",
  nodes: [
    { id: "start", type: "start", label: "Inicio", x: 80, y: 60, config: {}, connections: {} },
    { id: "end", type: "end", label: "Fin", x: 80, y: 500, config: {}, connections: {} },
  ],
  edges: [],
  createdAt: new Date(),
  updatedAt: new Date(),
};

const renderCanvas = (innerWidth: number) => {
  Object.defineProperty(window, "innerWidth", {
    value: innerWidth,
    configurable: true,
  });
  return render(
    <FlowCanvas
      flow={flow as any}
      selectedNodeId={null}
      onSelectNode={() => {}}
      onMoveNode={() => {}}
      onConnectNodes={() => {}}
      onDeleteEdge={() => {}}
    />
  );
};

const nodeStyle = (container: HTMLElement, nodeId: string) => {
  const outer = container.querySelector(`[data-node-id="${nodeId}"]`) as HTMLElement;
  const node = outer?.querySelector("div[style]") as HTMLElement;
  return {
    width: node.style.width,
    height: node.style.height,
    node,
  };
};

describe("FlowCanvas hydration dimensions", () => {
  let originalInnerWidth: number;

  beforeEach(() => {
    originalInnerWidth = window.innerWidth;
  });

  afterEach(() => {
    Object.defineProperty(window, "innerWidth", {
      value: originalInnerWidth,
      configurable: true,
    });
  });

  it("viewport 768–1024 px: ajuste responsive tras el montaje a 186 × 106 px", () => {
    const { container } = renderCanvas(900);
    const start = nodeStyle(container, "start");
    // El primer render parte de 200 × 112 (sin mismatch con SSR);
    // el efecto de montaje ajusta a responsive (186 × 106 para 768–1024).
    expect(start.width).toBe("186px");
    expect(start.height).toBe("106px");
  });

  it("viewport < 420 px: ajuste responsive a 148 × 88 px", () => {
    const { container } = renderCanvas(300);
    const start = nodeStyle(container, "start");
    expect(start.width).toBe("148px");
    expect(start.height).toBe("88px");
  });

  it("viewport >= 1024 px: vuelve a 200 × 112 px tras el montaje", () => {
    const { container } = renderCanvas(1200);
    const start = nodeStyle(container, "start");
    expect(start.width).toBe("200px");
    expect(start.height).toBe("112px");
  });

  it("no falla al renderizar sin seleccionar nodo ni aristas", () => {
    const { container } = renderCanvas(900);
    expect(container).toBeDefined();
  });
});

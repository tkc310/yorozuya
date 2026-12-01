import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { PageBreadcrumb } from "./index";

function renderAt(path: string) {
  const root = createRootRoute({
    staticData: { crumb: "トップ" },
    component: () => (
      <>
        <PageBreadcrumb />
        <Outlet />
      </>
    ),
  });
  const home = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => <h1>トップ</h1>,
  });
  const sheet = createRoute({
    getParentRoute: () => root,
    path: "/skill-sheet",
    staticData: { crumb: "スキルシート" },
    component: () => <h1>スキルシート</h1>,
  });
  const router = createRouter({
    routeTree: root.addChildren([home, sheet]),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  render(<RouterProvider router={router} />);
}

afterEach(() => {
  cleanup();
});

describe("パンくずリスト", () => {
  it("トップではパンくずリストを出さない", async () => {
    renderAt("/");
    await screen.findByRole("heading", { name: "トップ" });
    expect(screen.queryByRole("navigation", { name: "パンくずリスト" })).toBeNull();
  });

  it("パンくずリストからトップに戻れる", async () => {
    renderAt("/skill-sheet");
    const nav = await screen.findByRole("navigation", { name: "パンくずリスト" });
    expect(within(nav).getByText("スキルシート").getAttribute("aria-current")).toBe("page");
    await userEvent.click(within(nav).getByRole("link", { name: "トップ" }));
    expect(await screen.findByRole("heading", { name: "トップ" })).toBeTruthy();
  });
});

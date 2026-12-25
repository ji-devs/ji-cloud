import { expect, it } from "vitest";
import { openDialog } from "./dialog";

it.each(["show", "showModal"] as const)("no control of the dialog can take the focus while it opens, and every one can afterwards: %s", (open) => {
  const dialog = document.createElement("dialog");
  dialog.innerHTML = "<p><button>a</button></p><div inert></div><button>b</button>";
  const seen: string[] = [];
  dialog[open] = () => void seen.push(dialog.innerHTML);
  openDialog(dialog, open);
  expect(seen).toEqual(['<p inert=""><button>a</button></p><div inert=""></div><button inert="">b</button>']);
  expect(dialog.innerHTML).toBe('<p><button>a</button></p><div inert=""></div><button>b</button>');
});

it("a dialog that cannot open leaves its controls usable", () => {
  const dialog = document.createElement("dialog");
  dialog.innerHTML = "<button>a</button>";
  dialog.showModal = () => {
    throw new Error("not connected");
  };
  expect(() => openDialog(dialog, "showModal")).toThrow("not connected");
  expect(dialog.innerHTML).toBe("<button>a</button>");
});

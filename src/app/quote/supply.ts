import { picture } from "../gl/kit";
import { publishedApps } from "../showcase/data";
import { createBlocks, type Blocks } from "./blocks";

// Cả trang chỉ dựng một bộ vẽ khối. Khu nào cần thì mượn, trả hết thì một lúc sau bộ vẽ được dọn để máy nhẹ.

let made: Promise<Blocks | null> | null = null, users = 0, timer = 0;

async function make(): Promise<Blocks | null> {
  // Icon app thật trên màn điện thoại của khối "app"; icon nào không tải được thì bỏ qua.
  const icons = await Promise.all(publishedApps.slice(0, 12).map(({ icon }) => picture(icon, true).catch(() => null)));
  await document.fonts.ready;
  return createBlocks(icons.filter((icon) => icon !== null), window.innerWidth < 760, () => {
    made = null;
  });
}

export function borrow() {
  users += 1;
  window.clearTimeout(timer);
  made ??= make().catch(() => null);
  let kept = true;
  return {
    ready: made,
    release() {
      if (!kept) return;
      kept = false;
      users -= 1;
      if (users > 0) return;
      timer = window.setTimeout(() => {
        const old = made;
        made = null;
        void old?.then((blocks) => blocks?.dispose());
      }, 8000);
    },
  };
}

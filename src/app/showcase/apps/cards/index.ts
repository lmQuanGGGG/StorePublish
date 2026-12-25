// Ảnh trên mặt thẻ dự án, mỗi ảnh hai cỡ: [576x432, 960x720]. Không qua bộ thu ảnh của Next vì nền trơn bị nén lại sẽ nổi ô vuông.

import audioSmall from "./audio-s.webp";
import audio from "./audio.webp";
import autofarmSmall from "./autofarm-s.webp";
import autofarm from "./autofarm.webp";
import cocineSmall from "./cocine-s.webp";
import cocine from "./cocine.webp";
import cocoSmall from "./coco-s.webp";
import coco from "./coco.webp";
import fptsSmall from "./fpts-s.webp";
import fpts from "./fpts.webp";
import hoantienSmall from "./hoantien-s.webp";
import hoantien from "./hoantien.webp";
import lightbaseSmall from "./lightbase-s.webp";
import lightbase from "./lightbase.webp";
import milkSmall from "./milk-s.webp";
import milk from "./milk.webp";
import myfptSmall from "./myfpt-s.webp";
import myfpt from "./myfpt.webp";
import nearuSmall from "./nearu-s.webp";
import nearu from "./nearu.webp";
import partnerSmall from "./partner-s.webp";
import partner from "./partner.webp";
import quadaSmall from "./quada-s.webp";
import quada from "./quada.webp";
import taixeSmall from "./taixe-s.webp";
import taixe from "./taixe.webp";
import trieuhySmall from "./trieuhy-s.webp";
import trieuhy from "./trieuhy.webp";
import vspSmall from "./vsp-s.webp";
import vsp from "./vsp.webp";
import wegoSmall from "./wego-s.webp";
import wego from "./wego.webp";
import zhaoxiSmall from "./zhaoxi-s.webp";
import zhaoxi from "./zhaoxi.webp";

export const photos = {
  audio: [audioSmall.src, audio.src],
  autofarm: [autofarmSmall.src, autofarm.src],
  cocine: [cocineSmall.src, cocine.src],
  coco: [cocoSmall.src, coco.src],
  fpts: [fptsSmall.src, fpts.src],
  hoantien: [hoantienSmall.src, hoantien.src],
  lightbase: [lightbaseSmall.src, lightbase.src],
  milk: [milkSmall.src, milk.src],
  myfpt: [myfptSmall.src, myfpt.src],
  nearu: [nearuSmall.src, nearu.src],
  partner: [partnerSmall.src, partner.src],
  quada: [quadaSmall.src, quada.src],
  taixe: [taixeSmall.src, taixe.src],
  trieuhy: [trieuhySmall.src, trieuhy.src],
  vsp: [vspSmall.src, vsp.src],
  wego: [wegoSmall.src, wego.src],
  zhaoxi: [zhaoxiSmall.src, zhaoxi.src],
} as const;

import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import type {
  AthTierListPayload,
  BreakingHeadlinePayload,
  GraphicTemplateId,
  SectorMoversPayload,
  TvlMilestonePayload,
} from "@defai/shared";
import { loadGraphicsFonts } from "./fonts.js";
import {
  buildAthTierListCard,
  buildBreakingHeadlineCard,
  buildSectorMoversCard,
  buildTvlMilestoneCard,
  type VNode,
} from "./templates.js";

export interface RenderedGraphic {
  svg: string;
  pngBuffer: Buffer;
  dataUrl: string;
  width: number;
  height: number;
  renderMs: number;
}

export function buildTemplateVNode(
  template: GraphicTemplateId,
  payload: unknown
): VNode {
  switch (template) {
    case "ath-tier-list":
      return buildAthTierListCard(payload as AthTierListPayload);
    case "breaking-headline":
      return buildBreakingHeadlineCard(payload as BreakingHeadlinePayload);
    case "sector-movers":
      return buildSectorMoversCard(payload as SectorMoversPayload);
    case "tvl-milestone":
      return buildTvlMilestoneCard(payload as TvlMilestonePayload);
  }
}

export async function renderGraphicCard(
  template: GraphicTemplateId,
  payload: unknown
): Promise<RenderedGraphic> {
  const start = Date.now();
  const vnode = buildTemplateVNode(template, payload);
  const fonts = loadGraphicsFonts();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const svg = await satori(vnode as any, {
    width: 1200,
    height: 675,
    fonts,
  });

  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: 1200 },
  });
  const pngBuffer = Buffer.from(resvg.render().asPng());
  const dataUrl = `data:image/png;base64,${pngBuffer.toString("base64")}`;

  return {
    svg,
    pngBuffer,
    dataUrl,
    width: 1200,
    height: 675,
    renderMs: Date.now() - start,
  };
}

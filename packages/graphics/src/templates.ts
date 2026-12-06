import {
  DEFAI_TOKENS,
  type AthTierListPayload,
  type BreakingHeadlinePayload,
  type SectorMoversPayload,
  type TvlMilestonePayload,
} from "@defai/shared";

// Minimal Satori VDOM helper (no JSX pragma needed in pure TS)
export interface VNode {
  type: string;
  props: Record<string, unknown>;
}

function h(
  type: string,
  props: Record<string, unknown> | null,
  ...children: Array<VNode | string | number | null | undefined | false>
): VNode {
  const flatChildren = children.filter(
    (c): c is VNode | string | number => c !== null && c !== undefined && c !== false
  );
  return {
    type,
    props: {
      ...(props ?? {}),
      children: flatChildren.length === 1 ? flatChildren[0] : flatChildren,
    },
  };
}

const C = DEFAI_TOKENS.colors;

function fmtUsd(value: number): string {
  if (value >= 1e12) return `$${(value / 1e12).toFixed(2)}T`;
  if (value >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
  if (value >= 1e6) return `$${(value / 1e6).toFixed(1)}M`;
  if (value >= 1000) return `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  if (value >= 1) return `$${value.toFixed(2)}`;
  return `$${value.toFixed(4)}`;
}

function fmtPct(value: number): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1)}%`;
}

function frameShell(
  badgeLabel: string,
  timestampLabel: string,
  body: VNode,
  footerNote = "Verified live via CoinGecko & DeFiLlama · @defaiscope"
): VNode {
  return h(
    "div",
    {
      style: {
        width: "1200px",
        height: "675px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: `linear-gradient(135deg, ${C.bgPrimary} 0%, ${C.bgSecondary} 55%, #231347 100%)`,
        color: C.textPrimary,
        fontFamily: "Plus Jakarta Sans",
        padding: "40px 48px",
        border: `2px solid ${C.borderSubtle}`,
      },
    },
    // Top brand header
    h(
      "div",
      {
        style: {
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        },
      },
      h(
        "div",
        { style: { display: "flex", alignItems: "center", gap: "14px" } },
        h(
          "div",
          {
            style: {
              width: "40px",
              height: "40px",
              borderRadius: "10px",
              background: C.gold,
              color: C.bgPrimary,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 700,
              fontSize: "20px",
              fontFamily: "JetBrains Mono",
            },
          },
          "DS"
        ),
        h(
          "div",
          { style: { display: "flex", flexDirection: "column" } },
          h(
            "span",
            {
              style: {
                fontSize: "20px",
                fontWeight: 700,
                letterSpacing: "0.06em",
                color: C.textPrimary,
              },
            },
            "DEFAI SCOPE"
          ),
          h(
            "span",
            {
              style: {
                fontSize: "12px",
                color: C.lavender,
                letterSpacing: "0.12em",
                fontFamily: "JetBrains Mono",
              },
            },
            "AUTOMATED MARKET INTELLIGENCE"
          )
        )
      ),
      h(
        "div",
        { style: { display: "flex", alignItems: "center", gap: "12px" } },
        h(
          "div",
          {
            style: {
              padding: "8px 16px",
              borderRadius: "999px",
              background: C.goldMuted,
              border: `1px solid ${C.borderStrong}`,
              color: C.gold,
              fontSize: "13px",
              fontWeight: 700,
              fontFamily: "JetBrains Mono",
            },
          },
          badgeLabel
        ),
        h(
          "span",
          {
            style: {
              fontSize: "13px",
              color: C.lavenderMuted,
              fontFamily: "JetBrains Mono",
            },
          },
          timestampLabel
        )
      )
    ),
    // Main body
    h(
      "div",
      {
        style: {
          display: "flex",
          flexDirection: "column",
          flex: 1,
          justifyContent: "center",
          marginTop: "20px",
          marginBottom: "20px",
        },
      },
      body
    ),
    // Footer
    h(
      "div",
      {
        style: {
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderTop: `1px solid ${C.borderSubtle}`,
          paddingTop: "16px",
          fontSize: "13px",
          color: C.lavenderMuted,
          fontFamily: "JetBrains Mono",
        },
      },
      h("span", null, footerNote),
      h("span", { style: { color: C.gold } }, "x.com/defaiscope")
    )
  );
}

/**
 * Template 1: Distance from ATH Tier List (Live CoinGecko /coins/markets)
 */
export function buildAthTierListCard(payload: AthTierListPayload): VNode {
  const tiers: Array<{ label: string; color: string; min: number; max: number }> = [
    { label: "0% to -35%", color: C.positive, min: -35, max: 10 },
    { label: "-35% to -60%", color: C.gold, min: -60, max: -35 },
    { label: "-60% to -80%", color: "#F97316", min: -80, max: -60 },
    { label: "Below -80%", color: C.negative, min: -100, max: -80 },
  ];

  const rows = tiers.map((tier) => {
    const matched = payload.items.filter(
      (item) => item.athChangePct <= tier.max && item.athChangePct > tier.min
    );

    return h(
      "div",
      {
        style: {
          display: "flex",
          alignItems: "center",
          background: C.bgCard,
          border: `1px solid ${C.borderSubtle}`,
          borderRadius: "14px",
          padding: "12px 18px",
          gap: "18px",
        },
      },
      h(
        "div",
        {
          style: {
            width: "165px",
            padding: "10px 12px",
            borderRadius: "10px",
            background: "rgba(19, 11, 41, 0.7)",
            borderLeft: `4px solid ${tier.color}`,
            color: tier.color,
            fontSize: "15px",
            fontWeight: 700,
            fontFamily: "JetBrains Mono",
          },
        },
        tier.label
      ),
      h(
        "div",
        {
          style: {
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
            flex: 1,
          },
        },
        ...(matched.length > 0
          ? matched.slice(0, 5).map((coin) =>
              h(
                "div",
                {
                  style: {
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    padding: "8px 14px",
                    borderRadius: "10px",
                    background: "rgba(19, 11, 41, 0.55)",
                    border: `1px solid ${C.borderSubtle}`,
                  },
                },
                h(
                  "span",
                  {
                    style: {
                      fontWeight: 700,
                      fontSize: "16px",
                      color: C.textPrimary,
                    },
                  },
                  `$${coin.symbol.toUpperCase()}`
                ),
                h(
                  "span",
                  {
                    style: {
                      fontSize: "14px",
                      color: C.lavender,
                      fontFamily: "JetBrains Mono",
                    },
                  },
                  fmtUsd(coin.currentPrice)
                ),
                h(
                  "span",
                  {
                    style: {
                      fontSize: "14px",
                      fontWeight: 700,
                      color: tier.color,
                      fontFamily: "JetBrains Mono",
                    },
                  },
                  `${coin.athChangePct.toFixed(1)}%`
                )
              )
            )
          : [
              h(
                "span",
                {
                  style: {
                    color: C.lavenderMuted,
                    fontSize: "14px",
                    fontFamily: "JetBrains Mono",
                  },
                },
                "No tracked assets in this band"
              ),
            ])
      )
    );
  });

  const body = h(
    "div",
    { style: { display: "flex", flexDirection: "column", gap: "14px" } },
    h(
      "div",
      { style: { display: "flex", flexDirection: "column", gap: "4px", marginBottom: "6px" } },
      h("span", { style: { fontSize: "34px", fontWeight: 700 } }, payload.title),
      h("span", { style: { fontSize: "16px", color: C.textSecondary } }, payload.subtitle)
    ),
    ...rows
  );

  return frameShell(
    "TIER LIST · LIVE ATH",
    payload.timestampLabel,
    body,
    "Zero manual math · Live /coins/markets snapshot · @defaiscope"
  );
}

/**
 * Template 2: Breaking News Headline Card (Enforces right-side flag placement)
 */
export function buildBreakingHeadlineCard(payload: BreakingHeadlinePayload): VNode {
  const ticker = payload.ticker;
  const deltaColor =
    ticker && ticker.change24h >= 0 ? C.positive : C.negative;

  const body = h(
    "div",
    {
      style: {
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: "24px",
        background: C.bgCard,
        border: `1px solid ${C.borderSubtle}`,
        borderRadius: "20px",
        padding: "36px 40px",
      },
    },
    h(
      "div",
      {
        style: {
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: "24px",
        },
      },
      h(
        "div",
        { style: { display: "flex", flexDirection: "column", gap: "16px", flex: 1 } },
        h(
          "div",
          {
            style: {
              display: "flex",
              alignItems: "center",
              gap: "12px",
            },
          },
          h(
            "span",
            {
              style: {
                padding: "6px 14px",
                borderRadius: "8px",
                background: C.gold,
                color: C.bgPrimary,
                fontSize: "15px",
                fontWeight: 700,
                fontFamily: "JetBrains Mono",
              },
            },
            payload.opener.replace(/:$/, "")
          ),
          h(
            "span",
            {
              style: {
                fontSize: "14px",
                color: C.lavender,
                fontFamily: "JetBrains Mono",
              },
            },
            payload.category.toUpperCase()
          )
        ),
        h(
          "div",
          {
            style: {
              fontSize: "42px",
              fontWeight: 700,
              lineHeight: 1.18,
              color: C.textPrimary,
            },
          },
          payload.headline
        ),
        payload.subline
          ? h(
              "div",
              { style: { fontSize: "19px", color: C.textSecondary, lineHeight: 1.4 } },
              payload.subline
            )
          : null
      ),
      // Editorial rule: Country flag is ALWAYS placed on the right
      payload.flagEmoji
        ? h(
            "div",
            {
              style: {
                width: "96px",
                height: "96px",
                borderRadius: "18px",
                background: "rgba(19, 11, 41, 0.65)",
                border: `1px solid ${C.borderSubtle}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "44px",
              },
            },
            payload.flagEmoji
          )
        : null
    ),
    ticker
      ? h(
          "div",
          {
            style: {
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "16px 22px",
              borderRadius: "14px",
              background: "rgba(19, 11, 41, 0.72)",
              border: `1px solid ${C.borderSubtle}`,
              fontFamily: "JetBrains Mono",
            },
          },
          h(
            "div",
            { style: { display: "flex", alignItems: "center", gap: "18px" } },
            h(
              "span",
              { style: { fontSize: "20px", fontWeight: 700, color: C.gold } },
              `$${ticker.symbol.toUpperCase()}`
            ),
            h(
              "span",
              { style: { fontSize: "20px", fontWeight: 700, color: C.textPrimary } },
              fmtUsd(ticker.price)
            ),
            h(
              "span",
              { style: { fontSize: "18px", fontWeight: 700, color: deltaColor } },
              `${fmtPct(ticker.change24h)} (24h)`
            )
          ),
          ticker.marketCap
            ? h(
                "span",
                { style: { fontSize: "15px", color: C.lavender } },
                `MCAP ${fmtUsd(ticker.marketCap)}`
              )
            : null
        )
      : null
  );

  return frameShell("BREAKING WIRE", payload.timestampLabel, body);
}

/**
 * Template 3: DeFi / AI Sector Movers Card
 */
export function buildSectorMoversCard(payload: SectorMoversPayload): VNode {
  const sectorColor = payload.sectorChange24h >= 0 ? C.positive : C.negative;

  const rows = payload.movers.slice(0, 5).map((m, idx) => {
    const color = m.change24h >= 0 ? C.positive : C.negative;
    return h(
      "div",
      {
        style: {
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "14px 22px",
          borderRadius: "12px",
          background: C.bgCard,
          border: `1px solid ${C.borderSubtle}`,
        },
      },
      h(
        "div",
        { style: { display: "flex", alignItems: "center", gap: "16px" } },
        h(
          "span",
          {
            style: {
              width: "28px",
              fontSize: "15px",
              color: C.lavenderMuted,
              fontFamily: "JetBrains Mono",
            },
          },
          `0${idx + 1}`
        ),
        h(
          "span",
          { style: { fontSize: "20px", fontWeight: 700, color: C.textPrimary } },
          `$${m.symbol.toUpperCase()}`
        ),
        h("span", { style: { fontSize: "16px", color: C.textSecondary } }, m.name)
      ),
      h(
        "div",
        {
          style: {
            display: "flex",
            alignItems: "center",
            gap: "28px",
            fontFamily: "JetBrains Mono",
          },
        },
        h("span", { style: { fontSize: "17px", color: C.lavender } }, `VOL ${fmtUsd(m.volume24h)}`),
        h("span", { style: { fontSize: "19px", fontWeight: 700 } }, fmtUsd(m.price)),
        h(
          "span",
          {
            style: {
              minWidth: "96px",
              textAlign: "right",
              fontSize: "19px",
              fontWeight: 700,
              color,
            },
          },
          fmtPct(m.change24h)
        )
      )
    );
  });

  const body = h(
    "div",
    { style: { display: "flex", flexDirection: "column", gap: "12px" } },
    h(
      "div",
      {
        style: {
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          marginBottom: "8px",
        },
      },
      h("span", { style: { fontSize: "34px", fontWeight: 700 } }, payload.title),
      h(
        "span",
        {
          style: {
            fontSize: "22px",
            fontWeight: 700,
            color: sectorColor,
            fontFamily: "JetBrains Mono",
          },
        },
        `${payload.sectorName} ${fmtPct(payload.sectorChange24h)}`
      )
    ),
    ...rows
  );

  return frameShell("SECTOR ROTATION", payload.timestampLabel, body);
}

/**
 * Template 4: Protocol / TVL Milestone Card (DeFiLlama + CoinGecko)
 */
export function buildTvlMilestoneCard(payload: TvlMilestonePayload): VNode {
  const tvlColor = payload.tvlChange24h >= 0 ? C.positive : C.negative;
  const tokColor =
    (payload.tokenChange24h ?? 0) >= 0 ? C.positive : C.negative;

  const statBox = (label: string, value: string, accent: string = C.textPrimary) =>
    h(
      "div",
      {
        style: {
          flex: 1,
          display: "flex",
          flexDirection: "column",
          gap: "8px",
          padding: "22px 24px",
          borderRadius: "16px",
          background: "rgba(19, 11, 41, 0.7)",
          border: `1px solid ${C.borderSubtle}`,
        },
      },
      h(
        "span",
        {
          style: {
            fontSize: "13px",
            color: C.lavenderMuted,
            fontFamily: "JetBrains Mono",
            letterSpacing: "0.08em",
          },
        },
        label
      ),
      h(
        "span",
        {
          style: {
            fontSize: "34px",
            fontWeight: 700,
            color: accent,
            fontFamily: "JetBrains Mono",
          },
        },
        value
      )
    );

  const body = h(
    "div",
    {
      style: {
        display: "flex",
        flexDirection: "column",
        gap: "24px",
        background: C.bgCard,
        border: `1px solid ${C.borderSubtle}`,
        borderRadius: "20px",
        padding: "36px 40px",
      },
    },
    h(
      "div",
      { style: { display: "flex", flexDirection: "column", gap: "10px" } },
      h(
        "span",
        {
          style: {
            fontSize: "15px",
            color: C.gold,
            fontFamily: "JetBrains Mono",
            fontWeight: 700,
          },
        },
        `${payload.protocolName.toUpperCase()}${payload.chain ? ` · ${payload.chain.toUpperCase()}` : ""}`
      ),
      h(
        "span",
        { style: { fontSize: "42px", fontWeight: 700, lineHeight: 1.15 } },
        payload.headline
      )
    ),
    h(
      "div",
      { style: { display: "flex", gap: "16px" } },
      statBox("TOTAL VALUE LOCKED", fmtUsd(payload.tvlUsd), C.gold),
      statBox("24H TVL DELTA", fmtPct(payload.tvlChange24h), tvlColor),
      payload.fees24hUsd
        ? statBox("24H PROTOCOL FEES", fmtUsd(payload.fees24hUsd), C.lavender)
        : payload.tokenSymbol && payload.tokenPrice !== undefined
          ? statBox(
              `$${payload.tokenSymbol.toUpperCase()} LIVE`,
              `${fmtUsd(payload.tokenPrice)} (${fmtPct(payload.tokenChange24h ?? 0)})`,
              tokColor
            )
          : statBox("VERIFICATION", "ON-CHAIN LIVE", C.positive)
    )
  );

  return frameShell("ON-CHAIN MILESTONE", payload.timestampLabel, body);
}

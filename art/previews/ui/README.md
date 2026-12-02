# One street, everywhere

Four static 390 × 700 mockups for Claude and the user to review. They use example run data. All labels and prices should be rendered in code.

- [Shop](shop.png) puts the crew on marked pavement, recruiting under the shutter, and equipment on the counter. The copy offer shows the upgrade benefit in its tag. Reserve and Bag sit next to the crew. The lower action stays in the same position throughout the shop flow.
- [Inspecting an offer](shop-inspecting-offer.png) keeps the formation visible and uses the counter area for a paper business card. The selected recruit's tag changes color and the primary action becomes Recruit. Close restores the shop actions.
- [Prep](prep.png) places both formations on the same stage with their front rows facing across the line. A-Tai uses a portrait standee. Start fight should transition directly into playback on the same stage.
- [District map](district-map.png) shows where the path forks, rejoins, and leads to Jin-shao. The current choice has a handbill with a threat and reward next to the action. This draft uses Wanhua scene art as a placeholder for a purpose-built map. The node labels stand in for the planned icons, and the current stop marker stands in for the scooter token.

The storefront keeps the illustrated art and uses pixel fighters at native scale. Prep uses the pixel district backdrop. The contact line and marked floor are the common elements that make the two treatments feel related. Start with this mixed approach and check it on a phone before committing to new full-scene art. The flat pavement, counter, tags, and map markers in these mockups establish size and placement for the later art pass.

## Wanhua map study

[Wanhua map](wanhua-map.png) is the updated 390 × 700 chapter-one mockup. It uses a [text-free backdrop](wanhua-map-backdrop.png) with clear space for the route. The scooter marks the last completed stop. Gold marks the selected next stop, green marks the other available choice, and quieter markers show future stops. The boss remains easy to find at the banquet hall. The bottom handbill shows the selected stop’s threat and reward before the player commits.

The symbols are drawn for this study at 16 × 16 and displayed at 2×. They represent a glove for a fight, a speech bubble for an event, a diamond for an elite, an awning for a market, and a crown for a boss. Route lines, labels, and markers are separate from the backdrop in the design so they can follow the actual run. The art is ready for visual review before integration.

[Zhongshan at night](zhongshan-map.png) uses the same 390 × 700 route layout. The [text-free backdrop](zhongshan-map-backdrop.png) puts the lounge and noodle stall at the edges and uses Tian-dong’s illuminated headquarters as the route destination. The layout shows an example chapter-two fork with Arcade Gang selected.

For integration, use `scenes/map_wanhua.webp` and `scenes/map_zhongshan.webp` under `public/art/`. Both preserve the 1122 × 1402 source framing. At 390 × 700, the artwork viewport begins at y=75 and is 390 × 459. Center the horizontal crop and keep the top visible. Marker centers in viewport-local coordinates are y=410, 330, 250, 179, and 104 from the start to the boss. The center line is x=195 and the forks are x=137 and x=252. Both backdrops use these anchors. Endless chapters can reuse Zhongshan.

The six transparent 16 × 16 PNGs in `public/art/nodes/` are ready to draw at 32 × 32 with nearest-neighbor scaling. Marker rings and labels are supplied by the UI. The art pipeline registers `nodes` and emits `.png`. Claude can add `nodes` to the runtime pixel category list in `src/ui/art.ts` when wiring up the map.

## Start screen

[First-run state](start-first-run.png) and [faction selected](start-faction-selected.png) are 390 × 700 studies. The opening crew stands on the street. The faction choice previews its guaranteed recruit by filling the third spot and naming who joins. Use the existing sprite or portrait standee. Keep the leader perk and starting shop gold together. The footer previews the next step and opens the existing house-rule picker. The opening fight begins after the player commits a house rule through the existing flow.

For profiles with multiple available leaders, make the crew card open a leader picker with 44 px targets. Update both crew sprites and the perk when the leader changes. Put locked leader requirements in the picker, and locked faction prices under Unlock packs. If a run can be resumed, preserve the existing resume behavior. Keep the three starting factions in the first viewport on a fresh profile. Allow the faction list to scroll above the pinned footer when more packs are unlocked. Use stronger type and a selected radio state alongside the gold outline so the choice stays legible without relying on color.

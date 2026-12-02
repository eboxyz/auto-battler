# Taipei Battler mobile UI handoff

Proposed interaction and visual design for Claude to implement. The [game design](design.md) governs mechanics. These layouts build on a narrow-browser review of the current shop, route map, and battle prep.

## Start with the shop

The shop is the most frequent stop. A player should be able to see their formation, compare the available recruits, and make a purchase or move on without scrolling. The current tall portraits and full-size empty slots compete for that space. The purchase panel also covers part of the formation, and both Recruit and Continue use the primary button style at once.

Use this order on a 390 × 700 CSS-pixel viewport:

1. **Run bar.** Shop title, chapter progress, gold balance, and a small House Rules button with a count. The title gets the strongest type. The gold total updates in place.
2. **Crew board.** Two compact rows of three equal tap targets, with a quiet marker for empty slots. Each occupied slot shows the fighter, level, and equipment marker. Reserve and Bag sit on one line below the board, with counts and clear button labels.
3. **Offer shelf.** Three short recruit cards in one row. Show the name, role, and price. For owned recruits, use the role line for the copy benefit, such as `1 more to Lv 2` or `Levels up now`. Put equipment offers and reroll directly under the recruit row. Keep sold slots in place until the next refresh.
4. **Action bar.** `Choose next stop` is the default primary action. Opening an offer gives `Recruit · 3 gold`, `Buy copy · 3 gold`, or `Buy · 3 gold` the primary position. A visible close control restores the default action. Keep the crew visible while comparing a purchase. If the details need more height, let the sheet body scroll above its pinned action.

After buying, close the offer, update the gold and destination immediately, and briefly mark the affected slot or level badge. If a purchase goes to reserve or the bag, show where it went and provide an optional shortcut there. When gold or capacity blocks a purchase, show the exact reason in the detail sheet.

## Apply the same structure across the run

- **Start.** Give the first pack choice the most space. Show the opening crew and leader perk in a compact persistent card while there is one leader. Each pack gets a crest, a one-line playstyle, and an optional roster preview. Keep the starting rule picker focused on three choices and show the selected pack above them.
- **Route.** Show the current fork first, as up to two equally weighted cards with encounter type, title, one-line threat or tradeoff, and reward. Below it, show the chapter as a compact connected route with the current step distinct and the boss visible. Tap future nodes for detail without changing the current selection. Confirm with `Go to [stop]` so the tap that inspects a choice and the tap that commits it stay distinct.
- **Prep.** Put rival back row, rival front row, friendly front row, then friendly back row on one board. Give enemy and friendly sides distinct labels and backgrounds. Show the rival's signature mechanic above the board and the projected reward near the title. Reuse the shop crew controls and keep `Start fight` anchored at the bottom. When moving or equipping, highlight eligible targets and show how to cancel.
- **Battle and result.** Let the stage occupy the main area. Keep health, shield, and charge distinct at a glance. Show speed and pause controls together. Tapping a fighter opens their inspector in a paused state. On victory, show the gold earned and the next action, such as `Open shop` or `Choose a house rule`. On defeat, show where the run ended and make the encounter breakdown expandable.
- **Event and market.** Use one short premise for events and put the actual costs and gains on the choice buttons. Reuse the shop shelf and purchase states for markets, with specialist stock and discounts visible on the offers themselves. The backdrop and title can establish location.
- **Between chapters.** Give rule and faction choices the same selectable card pattern as the opening. Keep the existing crew and run context visible in the header. Spell out what the second pack adds to future shop refreshes.

## Elements to design once and reuse

- **Fighter tile.** Draw the pixel sprite at a consistent scale and baseline. Use a portrait fallback where a sprite is missing. Include the name, level, and equipped item marker. Design occupied, empty, selected, valid destination, invalid destination, and recently upgraded states. Selection needs a visible outline or marker in addition to color.
- **Offer card.** Design recruit, copy, equipment, sold, selected, and unaffordable variants. Keep price and name stable across variants. Place full portrait, ability timing, and copy progress in the inspector. Equipment with a pixel preview may be used in a mockup. The illustrated exports are the complete currently registered set.
- **Inspector and inventory sheet.** Use a consistent title, close control, scrollable detail area, and action area. Specify what happens when opened from an offer, a crew slot, the reserve, the bag, a route node, or a paused fight. Return focus to the opening control when the sheet closes. When the bag is empty, an empty message belongs in the sheet.
- **Gold, progress, and rewards.** Give gold a coin plus a number with a screen-reader label. Use the same visual treatment for cost and reward, with text such as `Win` or `On arrival` to disambiguate. Use a compact progress marker in the run bar and the detailed path on the route screen.
- **Status and feedback.** Create a short purchase acknowledgment, an upgrade cue, a destination highlight, and a text reason for blocked actions. Keep the feedback near the affected control or tile. Provide a brief static cue when reduced motion is enabled.
- **Button hierarchy.** Use one emphasized action at a time. Secondary buttons handle reroll, inventory, and inspect. Keep mobile tap targets at least 44 × 44 CSS pixels, including close controls and condensed route nodes. Leave safe-area room below the action bar.

## Visual direction and assets

Use illustrated portraits where players have time to look at them, such as recruit inspection, leader selection, and the journal. Use pixel fighters on formation boards and the battle stage. Keep pixel art crisp at integer render scales where practical. Put location art along headers and outer edges, with opaque surfaces behind dense information. Use the existing shop and market scenes for the first pass. Map-node art can follow the settled map layout. [Art inventory](roster-and-art.md)

## First review pass

Prototype the shop in three states at 390 × 700: full crew with offers, selected recruit copy, and selected equipment with a populated bag. Then try 360 × 640 and larger system text. Check that the player can compare the squad and offers without scrolling in the default layout, that the primary action changes with context, and that details remain reachable when space is tight. Play one full sequence from shop purchase through route choice and battle prep before applying the layout to every screen.

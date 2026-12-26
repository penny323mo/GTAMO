# Map and district travel

The game needs a north-up map that fits all four areas, separate road guidance and boarding choices, and safe district changes on WebGL2 and WebGPU. This is an original express service for the game. Bus-stop positions come from the attributed OSM snapshot. It makes no promise about real timetables, fares, access or street accuracy.

- Round-trip between the local metric plane and the map with less than 1 mm error. Keep a chosen point under the cursor when zooming. Support phone controls, keyboard and pointer zoom, clear labels and attribution.
- The route follows directed road edges from the nearest routable node to the last node. Never draw a shortcut from the penultimate node across land or water to an arbitrary pin. Do not join disconnected points. All express anchors must have a road route from Roma.
- A user can inspect, set a marker or take the fictional service. Cancel restores the prior destination. A marked road route must never change the active mission. Conversation with a character is only possible at that character. No boarding while driving, pursued or indoors. Select only dry, unoccupied ground and validate the collision capsule on arrival. Freeze simulation until the latest worker result is committed. If no safe landing exists, retain the last district.
- Check real input through the atlas, street readback and motion after entering the peninsula, Taipa, Cotai and Coloane. This does not certify any streets or physical iPhone hardware.

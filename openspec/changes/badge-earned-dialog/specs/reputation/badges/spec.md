## MODIFIED Requirements

### Requirement: Insignias in Tu progreso
«Tu progreso» SHALL show the account's insignias:
- every offered insignia, earned or pending;
- for earned ones, the grado, edición, rarity, criterion description, next grado when one exists, and the date it was earned;
- for pending ones, the criterion;
- the three pending insignias or grados closest to being reached, with their progress in plain words.

An insignia earned, or raised to a higher grado, since the student last saw it SHALL open an «Insignia ganada» celebration dialog over «Tu progreso» once, when the section is on screen and earned insignias are not filtered out, playing its gem's «entrada» animation once (except for insignias without Lottie art, which show their static gem) and marking those insignias as seen. When multiple insignias are newly earned, the dialog SHALL step through them in order. With reduced motion, the animation SHALL NOT play. Clicking any earned insignia in «Tu progreso» SHALL also open the dialog to review it.

Inside the dialog:
- When the insignia unlocks a profile customization option currently unlocked for the account, the dialog SHALL announce that real unlock.
- When the insignia is eligible for the public profile and not yet featured within the account's featured limit, the dialog SHALL let the student feature it on their public profile via «Destacar en mi perfil» without overwriting other profile choices.
- Private insignias («Ojo atento») SHALL NOT offer «Destacar en mi perfil» and SHALL explain that they stay private.
- When a higher grado exists for the insignia, the dialog SHALL show the next grado and its target.

#### Scenario: Newly earned insignia opens celebration dialog
- **WHEN** a student opens «Tu progreso» with an unseen earned insignia
- **THEN** the «Insignia ganada» dialog opens with its gem playing the entrada animation once, its rarity, grado or edición, criterion, and «Seguir», and the insignia is marked as seen so it does not reopen on the next visit

#### Scenario: Salvavidas unlocks its avatar frame
- **WHEN** a student views «Salvavidas» in the «Insignia ganada» dialog and holds the unlocked `Marco Salvavidas` option
- **THEN** the dialog announces `Marco Salvavidas` and shows the next grado (`plata, con 150 «Me sirvió»`) when in bronce

#### Scenario: Featuring an eligible insignia from the dialog
- **WHEN** a student clicks «Destacar en mi perfil» for an eligible insignia while having a free featured slot
- **THEN** the insignia is added to `featuredBadges` while preserving existing profile customization choices

#### Scenario: Private insignia stays private in the dialog
- **WHEN** a student views «Ojo atento» in the «Insignia ganada» dialog
- **THEN** «Destacar en mi perfil» is not shown and the dialog states that the insignia is only visible to them

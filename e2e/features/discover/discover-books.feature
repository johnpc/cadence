Feature: Discover books
  Discover books is the books half of Discover: audiobooks NOT on Cadence yet.
  It shows what's trending on Hardcover (Open Library when the server has no
  Hardcover token), popular new releases and new books from the authors already
  on Cadence — every card says where the book stands with Cadence ("Already on
  Cadence", "Not on Cadence yet", "Being added to Cadence", "No audiobook edition
  exists yet") and offers one action: Open, or Add to Cadence, which picks an
  edition from BookGrab (MyAnonamouse) and downloads it into the Books library.
  BookGrab fails often (an expired MyAnonamouse session, say), so every failure
  is spelled out: a banner when it is unwell, its own error sentence in the
  editions sheet, and a Failed row (never a flipped card) when a grab is refused.
  Sign-in and the Jellyfin library are real; the plugin's Books Discover
  endpoints are faked at the network edge with Playwright route handlers.

  Scenario: Discover books shows trending books and where each stands with Cadence
    Given the server offers Discover books
    And I am signed in
    When I open Discover books
    Then I see the trending books with their Cadence status
    And the book shelves are laid out as grids with portrait covers

  @phone
  Scenario: On a phone the book shelves snap sideways and every status reads in full
    Given the server offers Discover books
    And I am signed in
    When I open Discover books
    Then I see the trending books with their Cadence status
    And the trending books shelf scrolls sideways with every status fully readable

  Scenario: Adding a book opens its editions and picking one puts it on its way
    Given the server offers Discover books
    And I am signed in
    When I open Discover books
    And I add the book "The Salt Road" to Cadence from its trending card
    Then the editions sheet lists the editions of "The Salt Road" with the best match first
    When I pick the best match
    Then a toast says "Adding The Salt Road to Cadence — Ines Varga, m4b"
    And the "The Salt Road" book card reads "Being added to Cadence"
    And BookGrab was asked to download "https://mam/t/salt-m4b"

  @phone
  Scenario: On a phone the editions open as a bottom sheet with tappable rows
    Given the server offers Discover books
    And I am signed in
    When I open Discover books
    And I add the book "The Salt Road" to Cadence from its trending card
    Then the editions sheet lists the editions of "The Salt Road" with the best match first
    And the editions sheet sits at the bottom of the phone screen

  Scenario: When BookGrab cannot search, the sheet shows its error verbatim
    Given the server offers Discover books
    And I am signed in
    When I open Discover books
    And I add the book "Glass Orchard" to Cadence from its trending card
    Then the editions sheet says "BookGrab’s MyAnonamouse session isn’t valid — refresh the session cookie in BookGrab" and offers Try again

  Scenario: A refused grab marks the row Failed and leaves the card as it was
    Given the server offers Discover books
    And BookGrab refuses every download
    And I am signed in
    When I open Discover books
    And I add the book "The Salt Road" to Cadence from its trending card
    And I pick the best match
    Then the picked edition reads "Failed" with "BookGrab’s MyAnonamouse session isn’t valid — refresh it"
    And a danger toast says "Couldn’t add The Salt Road — BookGrab’s MyAnonamouse session isn’t valid — refresh it"
    And the editions sheet is still open
    And the "The Salt Road" book card reads "Not on Cadence yet"

  Scenario: When BookGrab is unwell a banner says why and nothing can be added
    Given the server offers Discover books
    And BookGrab has a MyAnonamouse session problem
    And I am signed in
    When I open Discover books
    Then a banner reads "Book downloads aren’t working right now — BookGrab has no MyAnonamouse session. Refresh the session cookie in BookGrab."
    And every book Add button reads "Can’t add right now" and is disabled

  Scenario: An empty Books search offers to add it on Discover books
    Given the server offers Discover books
    And I am signed in
    When I open the Audiobooks tab
    And I search the audiobooks for "zzzxqqwvnotarealthing"
    Then I see "Not on Cadence? Add it"
    When I choose to add it on Discover
    Then I land on Discover books searching for "zzzxqqwvnotarealthing"

  Scenario: A book's page shows its description, genres and the one action
    Given the server offers Discover books
    And I am signed in
    When I open Discover books
    And I open the "The Salt Road" book page from Discover books
    Then the book page says "Book · 2024", "by Mira Castellan" and "Not on Cadence yet"
    And the book page shows its description with "More" that expands it
    And the book page shows 3 genres and a "View on Hardcover" link

  @phone
  Scenario: A book's page reads well on a phone
    Given the server offers Discover books
    And I am signed in
    When I open Discover books
    And I open the "The Salt Road" book page from Discover books
    Then the book page says "Book · 2024", "by Mira Castellan" and "Not on Cadence yet"
    And the book page fits the phone's width

  Scenario: A trending book already on Cadence opens in the library
    Given the server offers Discover books
    And I am signed in
    When I open Discover books
    And I open "Harbor Winds" from its trending card
    Then I am on the library page of "Harbor Winds"

  Scenario: Every book shows how long it runs, in the library and on Discover
    Given the server offers Discover books
    And I am signed in
    When I open the Audiobooks tab
    Then the "Harbor Winds" row shows the book’s length
    When I open Discover books
    Then the "The Salt Road" card’s meta line reads "10h 30m · ★ 4.4 · 16k readers"

  @phone
  Scenario: On a phone the length fits the row without breaking it
    Given the server offers Discover books
    And I am signed in
    When I open the Audiobooks tab
    Then the "Harbor Winds" row shows the book’s length

  Scenario: Discover books is one tap away from Discover and from the Books tab
    Given the server offers Discover books
    And I am signed in
    When I open the Discover tab
    Then the Books entry card leads to Discover books
    When I open the Audiobooks tab
    Then the Books tab's compass leads to Discover books

  Scenario: A books-only server still gets the Discover tab, landing on books
    Given the server offers Discover books only
    And I am signed in
    When I tap the "Discover" tab
    Then I land on Discover books

  Scenario: From the community tells what readers on Cadence are up to
    Given the server offers Discover books with a community feed
    And I am signed in
    When I open Discover books
    Then the community shelf tells what readers did with "Harbor Winds"
    When I open "Harbor Winds" from its community card
    Then I am on the library page of "Harbor Winds"

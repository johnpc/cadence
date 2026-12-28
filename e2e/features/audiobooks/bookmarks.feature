Feature: Audiobook bookmarks
  With the CadenceConfig plugin installed, a listener marks the moment being heard
  with ONE tap — from the player, or from the book's page while it plays — and may
  add a note straight from the confirmation. The book's page lists every bookmark
  in listening order; tapping one jumps the player there, the list can be copied
  as text for a book club, and a bookmark can be deleted. Bookmarks are saved per
  user on the server, so they survive a reload. Without the plugin the app shows
  no bookmark control at all.

  Scenario: One tap marks the moment; a note follows; the list jumps back, copies and deletes
    Given the server stores bookmarks
    And I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I open the book "Harbor Winds"
    And I play the book from its detail page
    And I pause the book at 42 seconds into its first part
    And I open the full player
    And I bookmark the moment from the player
    Then a toast says "Bookmarked at 0:42 · Part 1 of 3" and offers to add a note
    When I add the note "The lighthouse keeper's confession" from the toast
    Then the server holds a bookmark at 0:42 with the note "The lighthouse keeper's confession"
    When I close the full player
    Then the book's page lists one bookmark: "0:42" in "Part 1 of 3" noted "The lighthouse keeper's confession"
    And the book's header counts "1 bookmark"
    And the bookmarks still read well on a phone-sized screen
    When I move the paused book to 5 seconds
    And I tap the bookmark at "0:42"
    Then the player sits within 2 seconds of 0:42
    When I copy the bookmarks as text
    Then the copied text is "Harbor Winds — Mara Quill" then "0:42 · Part 1 of 3 — The lighthouse keeper's confession"
    When I reload the app
    Then the book's page lists one bookmark: "0:42" in "Part 1 of 3" noted "The lighthouse keeper's confession"
    When I bookmark the moment from the book's page
    Then the book's header counts "2 bookmarks"
    When I delete the bookmark at "0:42"
    Then the book's page lists one bookmark: "0:05" in "Part 1 of 3" noted ""
    And the server holds no bookmark at 0:42

  Scenario: Without the plugin there is no bookmark control anywhere
    Given I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I open the book "Harbor Winds"
    And I play the book from its detail page
    And I open the full player
    Then the player offers no bookmark button
    When I close the full player
    Then the book's page has no bookmark button and no bookmarks section

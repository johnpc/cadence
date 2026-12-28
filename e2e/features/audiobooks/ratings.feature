Feature: Book ratings
  With the CadenceConfig plugin installed, a listener rates an audiobook 1–5 stars
  on its page. The rating is saved per user on the server, shows on the book's row
  in the Books tab, survives a reload, sorts the list, and can be cleared by picking
  the lit star again. Finishing a book invites a rating once. Without the plugin
  the app shows no star control at all.

  Scenario: Rating books saves them to your server, shows on their rows, sorts the list, and can be cleared
    Given the server stores book ratings
    And I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I open the book "Harbor Winds"
    Then the book's page offers a rating with no stars lit
    When I rate the book 4 stars
    Then the book's rating reads 4 stars
    And the app saved a 4-star rating for "Harbor Winds" on the server
    When I open the Audiobooks tab
    Then the row for "Harbor Winds" shows a 4-star rating
    When I open the book "Tide Clock"
    And I rate the book 5 stars
    Then the book's rating reads 5 stars
    When I reload the app
    And I open the Audiobooks tab
    Then the row for "Harbor Winds" shows a 4-star rating
    And the row for "Tide Clock" shows a 5-star rating
    When I sort the books by "Your rating"
    Then the books are listed as "Tide Clock", "Harbor Winds", then the rest
    When I sort the books by "A–Z"
    Then the books are listed as "Harbor Winds", "Iron Orchard", then the rest
    When I open the book "Tide Clock"
    And I pick the lit 5-star rating again
    Then the book's page offers a rating with no stars lit
    When I open the Audiobooks tab
    And I open the book "Harbor Winds"
    And I pick the lit 4-star rating again
    Then the book's page offers a rating with no stars lit
    And the server holds no rating for "Harbor Winds"
    When I open the Audiobooks tab
    Then the row for "Harbor Winds" shows no rating
    And the row for "Tide Clock" shows no rating

  Scenario: A rating reads right in the light theme and on a phone
    Given the server stores book ratings
    And I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I open the book "Harbor Winds"
    And I rate the book 4 stars
    Then the book's rating reads 4 stars
    And the rating reads the same in the light theme
    And the row for "Harbor Winds" shows its 4-star rating on a phone-sized screen
    When I open the book "Harbor Winds"
    And I pick the lit 4-star rating again
    Then the book's page offers a rating with no stars lit

  Scenario: Finishing a book invites you to rate it, once
    Given the server stores book ratings
    And the book "The Lighthouse Letters" is not marked finished
    And I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I open the book "The Lighthouse Letters"
    Then the book's page does not invite a rating
    When I mark the book as finished
    Then the book's page invites me to rate it
    When I rate the book 5 stars
    Then the book's page does not invite a rating
    And the book's rating reads 5 stars
    When I mark the book as unfinished
    And I pick the lit 5-star rating again
    Then the book's page offers a rating with no stars lit

  Scenario: Without a ratings plugin, no star control appears
    Given I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I open the book "Harbor Winds"
    Then the book's page has no rating control

Feature: Finished books — a reading log
  The Finished chip turns the Books tab into a reading log: only books with
  every part played, newest finished first, in year sections, each row dated
  with the day it was finished. A book marked finished long after the fact
  carries the day it was marked — so the date can be changed, from the row's
  "…" menu or the book's page, and the book moves to its real place in the log.
  A finish date can never be in the future.

  Scenario: The Finished view lists finished books newest first, by year, dated
    Given I am signed in
    And the book "Zero Hour" is not marked finished
    And the book "Kestrel Hour" was finished on "2025-03-01"
    And the book "Tide Clock" was finished on "2026-11-20"
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I filter the books to "Finished"
    Then the finished list shows "Tide Clock" before "Kestrel Hour"
    And the row for "Tide Clock" says "Finished Nov 20, 2026"
    And the row for "Kestrel Hour" says "Finished Mar 1, 2025"
    And the finished years read "2026" then "2025"
    And "Zero Hour" is not listed
    And the "Hide finished" filter is not offered

  Scenario: Changing a book's finish date from the list moves it in the log
    Given I am signed in
    And the book "Tide Clock" was finished on "2026-11-20"
    And the book "Zero Hour" was finished on "2024-01-01"
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I filter the books to "Finished"
    Then the finished list shows "Tide Clock" before "Zero Hour"
    When I set the finish date of "Zero Hour" to "2026-12-25" from the list
    Then the finished list shows "Zero Hour" before "Tide Clock"
    And the row for "Zero Hour" says "Finished Dec 25, 2026"
    And the server holds "2026-12-25" as the finish date of every part of "Zero Hour"
    But I cannot set the finish date of "Zero Hour" to tomorrow
    And the server holds "2026-12-25" as the finish date of every part of "Zero Hour"

  Scenario: A finished book's page shows its finish date and lets you correct it
    Given I am signed in
    And the book "Tide Clock" was finished on "2026-11-20"
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I open the book "Tide Clock"
    Then the book's page says it was finished on "Nov 20, 2026"
    When I change the finish date to "2026-10-05" on the book's page
    Then the book's page says it was finished on "Oct 5, 2026"
    And the server holds "2026-10-05" as the finish date of every part of "Tide Clock"

  Scenario: The Finished view reads as a log on a phone
    Given I am signed in
    And the book "Kestrel Hour" was finished on "2025-03-01"
    And the book "Tide Clock" was finished on "2026-11-20"
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I filter the books to "Finished"
    And the app is at phone width
    Then the finished years read "2026" then "2025"
    And the first year header and its first dated row are both in view

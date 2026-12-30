Feature: Your Bookshelf
  Cadence holds every audiobook on the server. Your Bookshelf is the ones YOU
  added — a small, personal shelf you can organise and search without the whole
  catalog in the way. When the CadenceConfig plugin stores bookshelves, the
  Books tab shows only your bookshelf; everything else on Cadence is one tap
  away, and any book you start or finish lands on your bookshelf by itself.

  Background:
    Given the server stores a bookshelf
    And I am signed in

  Scenario: A new reader is sent to Discover instead of being shown the whole catalog
    Given I have not started, finished or shortlisted any book
    When I open the Audiobooks tab
    Then the books tab is titled "Your Bookshelf"
    And my bookshelf is empty and invites me to the Discover tab
    And no book rows are listed

  Scenario: Adding a book from Cadence puts it on my bookshelf
    Given I have not started, finished or shortlisted any book
    When I open the Audiobooks tab
    And I browse everything on Cadence
    Then I see the Cadence catalog with books
    When I add "Tide Clock" to my bookshelf from the catalog
    Then the server holds "Tide Clock" on my bookshelf
    And the catalog row for "Tide Clock" says it is on my bookshelf
    When I go back to my bookshelf
    Then only "Tide Clock" is listed

  Scenario: Searching my bookshelf also offers matches from Cadence
    Given I have not started, finished or shortlisted any book
    And "Tide Clock" is on my bookshelf
    When I open the Audiobooks tab
    And I type "Zero" into the audiobook search
    Then "Zero Hour" is offered under "Also on Cadence"
    And no bookshelf result is listed
    When I add "Zero Hour" from the Also on Cadence results
    Then the server holds "Zero Hour" on my bookshelf

  Scenario: Books I had already finished are on my bookshelf from day one
    Given I have not started, finished or shortlisted any book
    And the book "Kestrel Hour" was finished on "2025-03-01"
    When I open the Audiobooks tab
    Then only "Kestrel Hour" is listed
    And the server holds "Kestrel Hour" on my bookshelf

  Scenario: Playing a book from Cadence adds it to my bookshelf
    Given I have not started, finished or shortlisted any book
    When I open the Audiobooks tab
    And I browse everything on Cadence
    And I play "Zero Hour" from the catalog
    Then the server holds "Zero Hour" on my bookshelf

  Scenario: Removing a book from its page takes it off my bookshelf
    Given I have not started, finished or shortlisted any book
    And "Tide Clock" is on my bookshelf
    When I open the Audiobooks tab
    And I open the book "Tide Clock"
    Then the book's page says it is on my bookshelf
    When I remove the book from my bookshelf on its page
    Then the server holds no bookshelf entry for "Tide Clock"

  Scenario: A book I asked Cadence to add is listed as coming to my bookshelf
    Given I have not started, finished or shortlisted any book
    And I asked Cadence to add "The Salt Road" by "Mira Castellan"
    When I open the Audiobooks tab
    Then "The Salt Road" is listed as coming to my bookshelf
    When I withdraw my request for "The Salt Road"
    Then the server holds no request for "The Salt Road"
    And nothing is listed as coming to my bookshelf

Feature: Audiobooks library
  The Audiobooks tab lists the Jellyfin Books library as grouped books. When the
  CadenceConfig plugin is installed it serves the library precomputed in one fast
  call; without it the app falls back to a native scan. Either way the tab shows
  the same real book rows.

  Scenario: The Audiobooks tab shows real books, filterable by search
    Given I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I search the audiobooks for a book that exists
    Then I see at least one matching book

  Scenario: Opening a book shows its full detail — description, facts, and chapters
    Given I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I open a multi-part book's detail page
    Then I see the book's title and a details block
    And I see the book's chapter or part list

  Scenario: An audiobook offers a playback-speed control in the player
    Given I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I open the first book's detail page
    And I play the book from its detail page
    And I open the full player
    Then I see the playback-speed control
    When I set the playback speed to 1.5x
    Then the playback speed reads "1.5×"

  Scenario: A book resumes where you left off after a reload, not from the start
    Given I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I open the first book's detail page
    And I play the book from its detail page
    And the book plays past its saved-position threshold
    And I reload the app
    Then the book resumes from where I left off

  Scenario: The player shows the part's progress and the whole book's, each labelled
    Given I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I open a multi-part book's detail page
    And I play the book from its detail page
    And I open the full player
    Then I see the current part's progress labelled with its part number
    And I see the whole book's progress labelled as the book, longer than the part

  Scenario: The audiobook player fits a desktop window, transport included
    Given I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I open a multi-part book's detail page
    And I play the book from its detail page
    And I open the full player
    Then the full player's play button is fully in view

  Scenario: Sharing a book copies a readable link
    Given I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I open the first book's detail page
    And I share the book
    Then the copied link is a readable link to "harbor-winds"

  Scenario: A readable book link opens the book
    Given I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I open the first book's detail page
    And I share the book
    And I open the copied link
    Then I see the book "Harbor Winds"
    When I open the book link "/audiobook/harbor-winds"
    Then I see the book "Harbor Winds"

  Scenario: A book link opened while signed out lands on the book after sign-in
    Given I open the app signed out
    When I open the readable link to the book "Harbor Winds" while signed out
    And I sign in with the test user's credentials
    Then I see the book "Harbor Winds"

  Scenario: The A–Z index jumps the list to a letter
    Given I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I jump to the letter "T" in the audiobook index
    Then the list is scrolled to the first book starting with "T"

  Scenario: Marking a book finished hides it behind Hide finished, and can be undone
    Given I am signed in
    And the book "The Lighthouse Letters" is not marked finished
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I open the book "The Lighthouse Letters"
    And I mark the book as finished
    Then the book's page says it is finished
    And the server has every part of "The Lighthouse Letters" marked played
    When I open the Audiobooks tab
    Then the row for "The Lighthouse Letters" says "Finished"
    When I filter the books to "Hide finished"
    Then "The Lighthouse Letters" is not listed
    When I turn off the "Hide finished" filter
    Then "The Lighthouse Letters" is listed again
    When I open the book "The Lighthouse Letters"
    And I mark the book as unfinished
    Then the book's page no longer says it is finished
    And the server has no part of "The Lighthouse Letters" marked played

  Scenario: A book started by accident can be cleared from Continue listening
    Given I am signed in
    And the book "Kestrel Hour" has never been started
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I start "Kestrel Hour" from its cover
    And the book plays past its saved-position threshold
    And I reload the app
    And I open the Audiobooks tab
    Then "Kestrel Hour" is under Continue listening
    When I resume playback of the loaded book
    And I clear the progress of "Kestrel Hour"
    Then "Kestrel Hour" is not under Continue listening
    And nothing is loaded in the player
    And the server keeps no progress for "Kestrel Hour"
    When I reload the app
    And I open the Audiobooks tab
    Then "Kestrel Hour" is not under Continue listening

  Scenario: Want to read shortlists books, and its view shows only them
    Given I am signed in
    And the book "Kestrel Hour" is not on the Want to read list
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I shortlist "Kestrel Hour" for Want to read from the list
    And I filter the books to "Want to read"
    Then only "Kestrel Hour" is listed
    When I remove "Kestrel Hour" from Want to read from the list
    Then "Kestrel Hour" is not listed
    When I filter the books to "All"
    Then "Kestrel Hour" is listed again

  Scenario: A book's page lists more by its author
    Given I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I open the book "Harbor Winds"
    Then the book's page lists more by its author, including "Tide Clock"

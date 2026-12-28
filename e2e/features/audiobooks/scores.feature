Feature: Community book scores
  Each book on the Books tab shows its average reader rating, looked up and
  cached by the CadenceConfig plugin from Hardcover (with the admin's token) or
  Open Library, and the book's page names the source and links to it. CI has
  no plugin, so the scores endpoint is faked at the network edge with the
  fixture books' real item ids; the rows and ordering asserted are real.

  Scenario: Scored books show their rating on the row, unscored ones show nothing
    Given the server serves community scores for the fixture books
    And I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    Then the row for "Kestrel Hour" shows a community score of "4.3"
    And the row for "Harbor Winds" shows a community score of "3.9"
    And the row for "The Lighthouse Letters" shows no community score

  Scenario: The book's page spells the score out and names its source
    Given the server serves community scores for the fixture books
    And I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I open the book "Kestrel Hour"
    Then the book's page says "4.3 · 12,345 ratings on Hardcover" linking to "https://hardcover.app/books/kestrel-hour"
    When I go back to the Audiobooks tab
    And I open the book "Harbor Winds"
    Then the book's page says "3.9 · 87 ratings on Open Library" linking to "https://openlibrary.org/works/OL1W"

  Scenario: Top rated puts the best-rated books first
    Given the server serves community scores for the fixture books
    And I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I sort the audiobooks by "Top rated"
    Then the first book listed is "Kestrel Hour", then "Harbor Winds"
    And no scored book is listed after an unscored one

  Scenario: On a phone the score still fits the row
    Given the server serves community scores for the fixture books
    And I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When the app is shown at phone width
    Then the row for "Kestrel Hour" shows a community score of "4.3"
    And the row for "Kestrel Hour" keeps its title and author in view

  Scenario: The score reads just as well in the light theme
    Given the server serves community scores for the fixture books
    And the app uses the light theme
    And I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    Then the row for "Kestrel Hour" shows a community score of "4.3"
    And the Books list reads in the light theme

  Scenario: Without the plugin feature there is no score anywhere
    Given the server serves no community scores
    And I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    Then no row shows a community score
    And the sort menu offers no "Top rated"

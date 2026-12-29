Feature: Series awareness
  Books that belong to a series are grouped and ordered by it. The series comes
  from the CadenceConfig plugin's book data (Hardcover) when the server has it,
  and otherwise from the title itself — "Low Water (Tidewater, Book 2)". CI's
  hermetic library has the three-book "Tidewater" series spelled out in its
  titles; the plugin is faked at the network edge for the server-data scenario.

  Scenario: Sorting by series groups a series in reading order, standalone books last
    Given I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I choose the "By series" audiobook sort
    Then the series section "Tidewater" lists in reading order:
      | #1 | Lantern Reach |
      | #2 | Low Water     |
      | #3 | Last Ferry    |
    And the series section "Tidewater" is labelled "3 books"
    And "Kestrel Hour" is listed as a standalone book
    And the A–Z index is not shown

  Scenario: A book's page says where it sits and points to the next in its series
    Given I am signed in
    And the book "Low Water (Tidewater, Book 2)" has never been started
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I open the book row "Lantern Reach"
    Then the book's page says it is "Book 1 of Tidewater"
    And the next in series is "Low Water"
    When I open the next in series
    Then the open book is "Low Water"
    And the book's page says it is "Book 2 of Tidewater"
    And the book's page points back to "Lantern Reach" as the previous in series
    When I follow the series line
    Then the Books tab shows the series section "Tidewater" in view, clear of the top bar
    And the Books tab URL no longer names a series

  Scenario: The server's series data wins over the title
    Given the server files "Harbor Winds" and "Low Water (Tidewater, Book 2)" under the series "Quill Harbour"
    And I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I choose the "By series" audiobook sort
    Then the series section "Quill Harbour" lists in reading order:
      | #1 | Harbor Winds |
      | #2 | Low Water    |
    And the series section "Tidewater" lists in reading order:
      | #1 | Lantern Reach |
      | #3 | Last Ferry    |
    And the series section "Tidewater" is labelled "2 of 3 in your library"
    When I open the book row "Harbor Winds"
    Then the book's page says it is "Book 1 of Quill Harbour"
    And the next in series is "Low Water"

  Scenario: A book outside any series shows no series line
    Given I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I open the book row "Kestrel Hour"
    Then the book's page has no series line and no next in series

  @phone
  Scenario: On a phone the series view reads the same
    Given I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I choose the "By series" audiobook sort
    Then the series section "Tidewater" lists in reading order:
      | #1 | Lantern Reach |
      | #2 | Low Water     |
      | #3 | Last Ferry    |

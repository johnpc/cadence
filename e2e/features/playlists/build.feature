Feature: Building a playlist
  Making a playlist should flow like Spotify: naming it lands you inside it,
  the empty playlist is a place to find and add songs without leaving, and
  adding a song from Search offers a way straight to that playlist.

  @playlist-build
  Scenario: A new playlist opens at once and fills from its own song finder
    Given I am signed in
    When I open the Library tab
    And I create a playlist called "E2E Build Mix"
    Then I am inside the "E2E Build Mix" playlist
    And the playlist invites me to find songs
    When I search the playlist finder for "love"
    And I add the first found song
    Then the found song shows as added
    And the playlist lists 1 track

  @playlist-build
  Scenario: Adding a song from Search offers to open the playlist
    Given I own an empty playlist called "E2E Build Target"
    And I am signed in
    When I open the Search tab
    And I search for "love"
    And I filter the playlist picker for "Target" and pick the only match
    Then the confirmation offers to view the playlist
    When I tap View on the confirmation
    Then I am inside the "E2E Build Target" playlist
    And the playlist lists 1 track

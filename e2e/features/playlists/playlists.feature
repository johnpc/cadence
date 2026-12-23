Feature: Playlists
  Playlists from Jellyfin show in Your Library, open to their tracks, and play
  as a queue.

  Scenario: Opening a playlist shows its tracks and plays them
    Given I am signed in
    When I open the Library tab
    And I open the first playlist
    Then I see the playlist tracks
    When I play the playlist
    Then the Now-Playing bar shows a track

  Scenario: Opening a playlist renders its tracks promptly
    Given I am signed in
    When I open the Library tab
    And I time opening the first playlist
    Then the playlist opened within a reasonable time

  Scenario: Playing a playlist labels the full player "Playing from playlist"
    Given I am signed in
    When I open the Library tab
    And I open the first playlist
    Then I see the playlist tracks
    When I play the playlist
    And I open the full player
    Then the full player shows it is playing from a playlist

  Scenario: Shuffle-playing a playlist starts it with shuffle on
    Given I am signed in
    When I open the Library tab
    And I open the first playlist
    Then I see the playlist tracks
    And the playlist offers Shuffle right beside Play
    When I shuffle-play the playlist
    Then the Now-Playing bar shows a track
    When I open the full player
    Then shuffle is on

  Scenario: A playlist can be renamed
    Given I am signed in
    When I open the Library tab
    And I open the first playlist
    Then I see the playlist tracks
    When I open the rename prompt
    Then I see the rename prompt prefilled with the playlist name

  Scenario: The playlist play button pauses in place once it is playing
    Given I am signed in
    When I open the Library tab
    And I open the first playlist
    Then I see the playlist tracks
    When I play the playlist
    Then the Now-Playing bar shows a track
    And the playlist play button becomes a pause button
    When I press the playlist play button
    Then playback is paused

  Scenario: A playlist recommends songs to add and lets me dismiss them
    Given I am signed in
    When I open the Library tab
    And I open the first playlist
    Then I see the playlist tracks
    And I see recommended songs to add
    When I dismiss the first recommendation
    Then a different recommendation takes its place

  Scenario: Finding a song within a playlist narrows the list
    Given I am signed in
    When I open the Library tab
    And I open the first playlist
    Then I see the playlist tracks
    And I can find within the playlist

Feature: Listening with no connection
  With no connection to the server, Cadence becomes the same on-device player
  Offline mode gives you — the offline Home, Downloads, downloads-only search —
  and says why in a band at the top. It plays only what is on the device: a
  song that isn't downloaded is skipped straight to the next download, and a
  like made offline is kept (even across a restart) and saved once the
  connection comes back — and so is every play: a song listened to offline
  counts as played, with the time it was played, once the server can be
  reached, so Recently played and anything else that reads your last play
  catch up instead of stopping at the last online song.

  Background:
    Given I am signed in
    And I have downloaded the 1st and 3rd songs of the album "Saltwater"

  Scenario: Opening the app with no connection shows the offline app and plays downloads
    When the server becomes unreachable
    And I reopen the app
    Then I see that I'm offline
    And Home is the offline home
    When I open the Downloads tab
    And I play my first downloaded song
    Then the audio element is playing from a local download

  Scenario: A partly downloaded album plays only its downloads offline
    When I play the album "Saltwater" from the start
    And the server becomes unreachable
    And I skip to the next song
    Then I'm told "Not downloaded — skipping to the next download."
    And "Salt and Cedar" plays from a local download
    When I skip to the next song
    Then I'm told "You’re offline — nothing else in this queue is downloaded."
    And playback stops
    When I press play
    Then I'm told "You’re offline — nothing else in this queue is downloaded."

  Scenario: Searching with no connection finds my downloads
    When the server becomes unreachable
    And I open the Search tab
    And I type "salt" into search
    Then search says it is showing my downloads
    And the search results are exactly my downloaded songs "Salt and Cedar" and "Undertow"
    When I play the search result "Salt and Cedar"
    Then "Salt and Cedar" plays from a local download

  @offline-like
  Scenario: A like made offline is saved when the connection comes back
    When I play the album "Saltwater" from the start
    And the phone loses its connection
    And I like the playing song from the full player
    And the phone's connection comes back
    Then the server has "Undertow" in Liked Songs

  @offline-like
  Scenario: A like made while the server is unreachable survives a restart and syncs
    When I play the album "Saltwater" from the start
    And the server becomes unreachable
    And I like the playing song from the full player
    Then I'm told "Liked — it’ll sync when you’re back online."
    When I reopen the app
    Then the playing song still shows as liked
    When the server is reachable again
    Then the server has "Undertow" in Liked Songs

  @offline-play
  Scenario: A song played while the server is unreachable counts as played once it is back
    When the server becomes unreachable
    And I reopen the app
    And I open the Downloads tab
    And I play my first downloaded song
    Then the audio element is playing from a local download
    And the server has not recorded a play of the playing song
    When the server is reachable again
    Then the server has recorded the play of that song

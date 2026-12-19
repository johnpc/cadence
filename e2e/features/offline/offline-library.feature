Feature: Offline library
  An iPod-style browser of downloaded content that needs no backend. Turning on
  Offline mode in Settings makes the app show only what's saved on the device,
  grouped into playlists, artists, albums, audiobooks, and songs — all playable
  with no connection.

  Scenario: Force offline mode and browse downloaded content
    Given I am signed in
    When I open the Search tab
    And I search for "love"
    Then I see song results
    When I download the first song result
    Then the first song result shows as downloaded
    When I turn on Offline mode in Settings
    And I open the offline library
    Then the offline library shows my downloaded content
    When I open the Songs section of the offline library
    Then I see a downloaded song there

  Scenario: Offline mode turns Cadence into a player for what's on this device
    Given I am signed in
    When I open the Search tab
    And I search for "love"
    Then I see song results
    When I download the first song result
    Then the first song result shows as downloaded
    When I turn on Offline mode in Settings
    And I open the offline home
    Then Home is the offline home, counting 1 downloaded song
    And the offline home has an "Albums" shelf with my downloaded album
    And the library tab is labelled "Downloads"
    When I open the Search tab
    Then search offers only my downloads
    When I open the Books tab in offline mode
    Then Books says I have no downloaded books
    When I open the first album on the offline home
    Then I see the album's downloaded songs
    When I open that album's regular page by URL
    Then I land on its downloaded songs instead
    When I turn Offline mode off from the offline home
    Then the library tab is labelled "Your Library"
    And Home shows the streaming shelves again

  Scenario: On a phone, Offline mode toggles cleanly and every tab shows its offline page
    Given I am using a phone
    And I am signed in
    When I open the Search tab
    And I search for "love"
    Then I see song results
    When I download the first song result
    Then the first song result shows as downloaded
    When I tap the phone tab "audiobooks"
    And I download the first book from its menu
    Then the first book shows as downloaded
    When I open Settings from the library tab and turn Offline mode on
    And I go back from Settings
    Then the Downloads tab page is showing
    When I tap the phone tab "home"
    Then the offline home is showing with the downloaded book
    When I tap the phone tab "search"
    Then the offline search page is showing
    When I tap the phone tab "audiobooks"
    Then the offline Books page lists the downloaded book
    When I turn Offline mode off from the offline home
    Then the streaming Home is showing
    When I open Settings from the library tab and turn Offline mode on
    And I tap the phone tab "search"
    Then the offline search page is showing
    When I tap the phone tab "library"
    Then the Downloads tab page is showing

Feature: Discover
  Discover is the tab for everything NOT on Cadence yet. It shows what's trending
  on Deezer, new releases from the artists you like and Deezer playlists to
  follow — every card says where it stands with Cadence ("Already on Cadence",
  "Not on Cadence yet", "Being added to Cadence") and offers one action: Add to
  Cadence (via Lidarr) or Follow (the playlist lands in Your Library and keeps
  syncing as songs arrive). Sign-in and the Jellyfin library are real; the
  CadenceConfig plugin's Discover endpoints, Lidarr and the Deezer import are
  faked at the network edge with Playwright route handlers.

  Scenario: The Discover tab shows what's trending on Deezer and where each artist stands with Cadence
    Given the server offers Discover
    And I am signed in
    When I open the Discover tab
    Then I see the trending artists with their Cadence status
    And the Discover sections are laid out as grids under the search bar

  @phone
  Scenario: On a phone the Discover shelves snap sideways and every status reads in full
    Given the server offers Discover
    And I am signed in
    When I open the Discover tab
    Then I see the trending artists with their Cadence status
    And the trending shelf scrolls sideways with every status fully readable

  Scenario: An artist not on Cadence can be added and flips to Being added
    Given the server offers Discover
    And I am signed in
    When I open the Discover tab
    And I add "Ghost Choir" to Cadence from its trending card
    Then a toast says "Adding Ghost Choir to Cadence"
    And the "Ghost Choir" card reads "Being added to Cadence"
    And Lidarr was asked to add "Ghost Choir"

  Scenario: A playlist card shows its coverage and following it puts it in Your Library
    Given the server offers Discover
    And I am signed in
    When I open the Discover tab
    Then the "Late Night Drive" playlist card reads "12 of 40 songs on Cadence now · the rest sync in over time"
    When I follow the "Late Night Drive" playlist
    Then a toast says "Added to Your Library — syncing"
    And the "Late Night Drive" playlist card reads "In Your Library"
    And the "Late Night Drive" playlist card reads "Kept in sync with Deezer"

  Scenario: The playlist page lists every song with its availability and the missing artists
    Given the server offers Discover
    And I am signed in
    When I open the Discover tab
    And I open the "Late Night Drive" playlist from Discover
    Then the playlist page is titled "Late Night Drive" by "Deezer Editors"
    And the playlist page says "Deezer playlist · 40 songs" and "12 of 40 songs on Cadence now"
    And the songs are marked "On Cadence" or "Syncs in later"
    And the missing artists "Ghost Choir" and "Velvet Static" can be added

  Scenario: A cold deep link to a Discover playlist shows its real title
    Given the server offers Discover
    And I am signed in
    When I open the Discover playlist link for "4321" in a fresh tab
    Then the playlist page is titled "Rooftop Sessions" by "Deezer Editors"
    And the playlist page says "Deezer playlist · 12 songs" and "2 of 12 songs on Cadence now"
    And the songs are marked "On Cadence" or "Syncs in later"

  @phone
  Scenario: The playlist page reads well on a phone
    Given the server offers Discover
    And I am signed in
    When I open the Discover tab
    And I open the "Late Night Drive" playlist from Discover
    Then the playlist page is titled "Late Night Drive" by "Deezer Editors"
    And the playlist page says "Deezer playlist · 40 songs" and "12 of 40 songs on Cadence now"
    And the songs are marked "On Cadence" or "Syncs in later"
    And the playlist page fits the phone's width

  Scenario: Searching Discover shows artists with their Cadence status and playlists to follow
    Given the server offers Discover
    And I am signed in
    When I open the Discover tab
    And I search Discover for "Lovelight"
    Then the artist results show "Lovelight Parade" as "Already on Cadence"
    And the artist results show "Ghost Choir" as "Not on Cadence yet"
    And the playlist results show "Lovelight Favourites"

  Scenario: An empty library search offers to add it on Discover
    Given the server offers Discover
    And I am signed in
    When I open the Search tab
    And I search for "zzzxqqwvnotarealthing"
    Then I see the no-results state
    And I see "Not on Cadence? Add it"
    When I choose to add it on Discover
    Then I land on Discover searching for "zzzxqqwvnotarealthing"

  Scenario: The old Requests address lands on Discover with its query
    Given the server offers Discover
    And I am signed in
    When I visit the old requests address for "ghost"
    Then I land on Discover searching for "ghost"

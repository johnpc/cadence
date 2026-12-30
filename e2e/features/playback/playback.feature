Feature: Playback
  Tapping a track starts playback: the Now-Playing bar appears with the track,
  and the full player opens. Real tracks come from the Jellyfin library.

  Scenario: Playing a track shows it in the Now-Playing bar
    Given I am signed in
    When I tap a track from search
    Then the Now-Playing bar shows a track
    And the audio element is loaded with a Jellyfin stream

  Scenario: Changing the music playback speed in Settings applies to the audio
    Given I am signed in
    When I tap a track from search
    And I set the music playback speed to "1.5" in settings
    Then the audio plays at 1.5x speed

  Scenario: Music has its own playback-speed control in the player
    Given I am signed in
    When I tap a track from search
    And I open the full player
    Then I see the playback-speed control
    When I set the playback speed to 1.5x
    Then the playback speed reads "1.5×"

  Scenario: An audiobook speed never leaks into music
    Given I am signed in
    When I set the audiobook playback speed to "1.5" in settings
    And I tap a track from search
    And I open the full player
    Then the playback speed reads "1×"

  Scenario: Music and audiobooks each keep their own playback speed
    Given I am signed in
    When I tap a track from search
    And I open the full player
    And I set the playback speed to 1.5x
    Then the playback speed reads "1.5×"
    When I close the full player
    And I open the Audiobooks tab
    Then I see the audiobook library with books
    When I open the first book's detail page
    And I play the book from its detail page
    And I open the full player
    Then the playback speed reads "1×"
    When I set the playback speed to 2x
    Then the playback speed reads "2×"
    When I close the full player
    And I tap a track from search
    And I open the full player
    Then the playback speed reads "1.5×"

  Scenario: Opening the full player and advancing to the next track
    Given I am signed in
    When I tap a track from search
    And I open the full player
    And I tap next
    Then the Now-Playing bar shows a track

  Scenario: The full player fits a desktop window
    Given I am signed in
    When I tap a track from search
    And I open the full player
    Then the full player's play button is fully in view

  Scenario: The now-playing track survives a reload
    Given I am signed in
    When I tap a track from search
    And I reload the app
    Then the Now-Playing bar shows a track

  Scenario: The full player shows the next track in the queue
    Given I am signed in
    When I open the Library tab
    And I open the first playlist
    Then I see the playlist tracks
    When I play the playlist
    And I open the full player
    Then the full player shows the next-up track

  Scenario: Advancing to the next track starts it from the beginning
    Given I am signed in
    When I open the Library tab
    And I open the first playlist
    Then I see the playlist tracks
    When I play the playlist
    And I let the current track play a little
    And I open the full player
    And I tap next
    Then the next track plays from the beginning

  Scenario: Pressing play after a playback failure starts the track again
    Given I am signed in
    When I tap a track from search
    And the track is actually playing
    And I press the spacebar
    And the paused track's stream dies
    Then the Now-Playing bar offers to retry
    When I press play in the Now-Playing bar
    Then the track is actually playing
    And the Now-Playing bar no longer offers to retry

  Scenario: A failed track shows a retry hint in the player
    Given I am signed in
    When I tap a track from search
    And the track is actually playing
    And I press the spacebar
    And the paused track's stream dies
    And I open the full player
    Then the full player offers to retry

  Scenario: Playback auto-resumes after an OS audio interruption ends
    Given I am signed in
    When I tap a track from search
    And the track is actually playing
    And an audio interruption pauses playback
    And the interruption ends
    Then the track is actually playing

  Scenario: A deliberate pause is not overridden when an interruption ends
    Given I am signed in
    When I tap a track from search
    And the track is actually playing
    And I press the spacebar
    Then playback is paused
    When the interruption ends
    Then playback is paused

  Scenario: The spacebar toggles playback
    Given I am signed in
    When I tap a track from search
    And I press the spacebar
    Then playback is paused

  Scenario: The S key toggles shuffle
    Given I am signed in
    When I tap a track from search
    And I open the full player
    And I press the "s" key
    Then shuffle is on

  Scenario: The repeat button cycles off then all then one
    Given I am signed in
    When I tap a track from search
    And I open the full player
    And I tap the repeat button
    Then repeat is set to "all"
    When I tap the repeat button
    Then repeat is set to "one"
    When I tap the repeat button
    Then repeat is set to "off"

  Scenario: Viewing lyrics for the playing track
    Given I am signed in
    When I tap a track from search
    And I open the full player
    And I open lyrics
    Then the lyrics sheet is shown

  Scenario: Saving the current queue as a playlist
    Given I am signed in
    When I tap a track from search
    And I open the full player
    And I open the queue
    Then I can save the queue as a playlist

  Scenario: The queue keeps row controls calm until you choose to edit
    Given I am signed in
    When I tap a track from search
    And I open the full player
    And I open the queue
    Then the queue rows show no move buttons
    When I tap Edit in the queue
    Then the queue rows show move buttons

  Scenario: The full player links the artist to their page
    Given I am signed in
    When I tap a track from search
    And I open the full player
    And I tap the artist in the full player
    Then I see the artist page

  Scenario: The full player shows the track's album and release year
    Given I am signed in
    When I tap a track from search
    And I open the full player
    Then the full player shows the track's album and release year
    When I tap the album in the full player
    Then I see the album page

  Scenario: Pausing tells Jellyfin the session is paused
    Given I am signed in
    When I tap a track from search
    And the track is actually playing
    Then Jellyfin shows this device's session as playing
    When I press the spacebar
    Then playback is paused
    And Jellyfin shows this device's session as paused

  # Ionic hides the tab bar while the keyboard is up; the mini-player must go
  # with it rather than float a tab bar's height above the keyboard (Dec-29
  # screenshot). The keyboard signal is Ionic's own re-broadcast event, which is
  # what a real phone fires — Playwright has no on-screen keyboard to raise.
  @phone
  Scenario: The mini-player steps aside while the keyboard is up
    Given I am signed in
    When I tap a track from search
    Then the Now-Playing bar shows a track
    When the on-screen keyboard opens
    Then the Now-Playing bar is hidden
    When the on-screen keyboard closes
    Then the Now-Playing bar is visible

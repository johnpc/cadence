Feature: Sleep timer
  The moon in the full player's header arms a sleep timer: a number of minutes,
  or the end of the current chapter (the current part of a multi-file book, or
  the song itself). Playback fades out over the timer's last ten seconds, then
  pauses; the timer clears itself and the next Play is back at full volume.

  So that a scenario can watch a whole timer run, the dev server honours a test
  seam that shortens one timer "minute" (window.__CADENCE_SLEEP_MINUTE_MS, read
  only in dev builds): here a minute lasts 4 s, so "5 min" runs for 20 s.

  Scenario: A minute timer counts down in the player, fades out and pauses playback
    Given a sleep-timer minute lasts 4 seconds
    And I am signed in
    When I tap a track from search
    And I open the full player
    And I set the sleep timer to "5 min"
    Then the sleep button counts down
    And the mini-player carries the sleep timer mark
    When the sleep timer fades the audio out
    Then playback is paused by the sleep timer
    And the sleep timer is off
    When I press play in the full player
    Then the audio plays at full volume

  Scenario: Turning a running timer off puts the volume back and keeps playing
    Given a sleep-timer minute lasts 4 seconds
    And I am signed in
    When I tap a track from search
    And I open the full player
    And I set the sleep timer to "5 min"
    And the sleep timer fades the audio out
    And I turn the sleep timer off
    Then the audio plays at full volume
    And the sleep timer is off

  Scenario: End of chapter pauses at the part boundary instead of moving on to the next part
    Given I am signed in
    When I open the Audiobooks tab
    Then I see the audiobook library with books
    When I open a multi-part book's detail page
    And I play the book from its detail page
    And the book plays to near the end of its first part
    And I open the full player
    And I set the sleep timer to "End of chapter"
    Then the sleep button counts down
    When the sleep timer fades the audio out
    Then playback is paused by the sleep timer
    And the player is still on the first part, not the next

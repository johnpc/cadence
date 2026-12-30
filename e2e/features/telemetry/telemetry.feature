Feature: Telemetry (opt-in usage counts)
  A server that turns metrics on (the CadenceConfig plugin's
  CADENCE_METRICS_ENABLED) learns HOW OFTEN things happen in the app — a launch,
  a search, a play — as one small batch of event names and counts, posted when
  the page goes away or once a minute. Never which song, which words or who.
  A server that has not turned it on hears nothing at all. The plugin is faked
  at the network edge; sign-in, search and playback are real.

  Scenario: When the server wants usage counts, the app sends one batch of names and counts
    Given the server has turned telemetry on
    And I am signed in
    When I open the Search tab
    And I search for "love"
    Then I see song results
    When I tap the first song result
    Then the Now-Playing bar shows a track
    When the page is hidden
    Then one usage batch was posted counting "app_launched" once, "search" at least once and "play_started" once
    And the batch carries only allowlisted event names and counts

  Scenario: When the server has not turned telemetry on, nothing is sent
    Given the server has telemetry off
    And I am signed in
    When I open the Search tab
    And I search for "love"
    Then I see song results
    When the page is hidden
    Then no usage batch was posted

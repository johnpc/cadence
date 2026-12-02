Feature: App Store banner on the web
  Cadence is also a native iPhone and iPad app. A visit to the web app shows a
  slim banner at the very top linking to it on the App Store, above the screen
  rather than over it. Dismissing the banner is remembered on this device, so it
  never nags again. (The native app itself never shows it.)

  Scenario: A first visit offers the App Store app without covering the screen
    Given I open the app signed out
    Then I see the App Store banner linking to the Cadence app
    And the App Store banner sits above the app, not over it

  Scenario: Signed in, the banner sits above the Home title
    Given I am signed in
    Then I see the App Store banner linking to the Cadence app
    And the App Store banner sits above the app, not over it

  Scenario: Dismissing the banner is remembered across visits
    Given I open the app signed out
    When I dismiss the App Store banner
    Then the App Store banner is gone
    When I reload the app
    Then I see the sign-in screen
    And the App Store banner is gone

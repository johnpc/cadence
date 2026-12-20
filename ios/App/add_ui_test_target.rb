#!/usr/bin/env ruby
# Adds an `AppUITests` XCUITest target to App.xcodeproj (idempotent).
#
# Same reasoning as add_test_target.rb: the pbxproj is Capacitor-generated and
# merge-hostile, so the xcodeproj gem makes the edit deterministically.
#   cd ios/App && ruby add_ui_test_target.rb
#
# The UI tests drive the REAL app (the WKWebView's buttons, exposed to
# accessibility) in the simulator — the only way to prove the in-app player
# controls move the native AVPlayer engine. scripts/ios-native-audio-sim.sh runs
# them against the hermetic Jellyfin through the recording proxy.
require "xcodeproj"

project_path = File.join(__dir__, "App.xcodeproj")
project = Xcodeproj::Project.open(project_path)

app = project.targets.find { |t| t.name == "App" }
raise "App target not found" unless app

if project.targets.any? { |t| t.name == "AppUITests" }
  puts "AppUITests target already exists — nothing to do."
  exit 0
end

ui = project.new_target(:ui_test_bundle, "AppUITests", :ios, app.deployment_target)
ui.add_dependency(app)

group = project.main_group.find_subpath("AppUITests", true)
group.set_source_tree("<group>")
Dir[File.join(__dir__, "AppUITests", "*.swift")].sort.each do |file|
  ref = group.new_file(file)
  ui.add_file_references([ref])
end

ui.build_configurations.each do |config|
  config.build_settings["PRODUCT_BUNDLE_IDENTIFIER"] = "com.johncorser.cadence.AppUITests"
  config.build_settings["PRODUCT_NAME"] = "$(TARGET_NAME)"
  config.build_settings["IPHONEOS_DEPLOYMENT_TARGET"] = app.deployment_target
  config.build_settings["SWIFT_VERSION"] = "5.0"
  config.build_settings["GENERATE_INFOPLIST_FILE"] = "YES"
  config.build_settings["CODE_SIGNING_ALLOWED"] = "NO"
  config.build_settings["TEST_TARGET_NAME"] = "App"
end

scheme = Xcodeproj::XCScheme.new
scheme.add_build_target(app, true)
scheme.add_test_target(ui)
scheme.save_as(project_path, "AppUITests", true)

project.save
puts "add_ui_test_target: AppUITests target + scheme added."

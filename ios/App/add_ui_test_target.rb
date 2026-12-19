#!/usr/bin/env ruby
# Adds the AppUITests target (XCUITest, hosted by the App) + a shared scheme, so
#   xcodebuild build-for-testing / test-without-building -scheme AppUITests
# can drive the real app in the simulator (scripts/ios-download-smoke.sh). The
# project file is generated and merge-hostile, so edits go through xcodeproj.
# Idempotent — bails if the target exists.
#   cd ios/App && ruby add_ui_test_target.rb
require "xcodeproj"

project_path = File.join(__dir__, "App.xcodeproj")
project = Xcodeproj::Project.open(project_path)
app = project.targets.find { |t| t.name == "App" } or raise "App target not found"

if project.targets.any? { |t| t.name == "AppUITests" }
  puts "AppUITests target already exists — nothing to do."
  exit 0
end

ui = project.new_target(:ui_test_bundle, "AppUITests", :ios, app.deployment_target)
ui.add_dependency(app)
group = project.main_group.find_subpath("AppUITests", true)
group.set_source_tree("<group>")
Dir[File.join(__dir__, "AppUITests", "*.swift")].sort.each do |file|
  ui.add_file_references([group.new_file(file)])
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
scheme.add_build_target(app)
scheme.add_test_target(ui)
scheme.save_as(project_path, "AppUITests", true)
project.save
puts "Added AppUITests target + scheme (hosted by App)."

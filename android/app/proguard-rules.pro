# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# If your project uses WebView with JS, uncomment the following
# and specify the fully qualified class name to the JavaScript interface
# class:
#-keepclassmembers class fqcn.of.javascript.interface.for.webview {
#   public *;
#}

# Uncomment this to preserve the line number information for
# debugging stack traces.
#-keepattributes SourceFile,LineNumberTable

# If you keep the line number information, uncomment this to
# hide the original source file name.
#-renamesourcefileattribute SourceFile

# --- Luck of the Deal ---
# Capacitor's core and its plugins (@capacitor/app, @capacitor/share) ship
# consumer rules that keep every Plugin subclass and its @PluginMethod /
# callback methods, which is everything the bridge finds by reflection.
# These are belt-and-braces keeps for what the WebView calls by name:
# the JS bridge's @JavascriptInterface methods (looked up from page script,
# invisible to R8) and the annotations they're marked with.
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.getcapacitor.** { *; }
-keep class com.luckofthedeal.app.** { *; }

# Keep line numbers in Play Console crash reports (the mapping file
# R8 writes is uploaded alongside the bundle to deobfuscate them).
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

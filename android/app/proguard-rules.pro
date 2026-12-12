# === KINETIX & CAPACITOR RELEASE PROGUARD RULES ===
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,SourceFile,LineNumberTable

# Lindungi seluruh kelas, plugin, service, dan receiver milik KinetiX
-keep class com.kinetix.fitness.** { *; }
-keepclassmembers class com.kinetix.fitness.** {
    @com.getcapacitor.PluginMethod <methods>;
    @android.webkit.JavascriptInterface <methods>;
    public *;
}

# Lindungi Capacitor Bridge & refleksi plugin
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * extends com.getcapacitor.Plugin {
    @com.getcapacitor.PluginMethod <methods>;
}

# Pertahankan nama file & nomor baris untuk stack trace crash yang terbaca
-renamesourcefileattribute SourceFile

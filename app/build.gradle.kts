import java.net.URI
import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.serialization)
}

// Android takes an update only from the key the installed copy is signed with, so there is one key for both
// kinds of build, and none without it. The file says where it is; it is never in the repo.
val signing = Properties().apply { rootProject.file("keystore.properties").inputStream().use(::load) }

// Where the Android Link hub is: "androidLinkHub=http://…:8765" in local.properties, as it is somebody's own machine.
val local = Properties().apply { rootProject.file("local.properties").inputStream().use(::load) }
val hub = URI(local.getValue("androidLinkHub").toString())

// Where helper/helper.py is, which asks Claude: "shotgunHelper=https://…", likewise.
val helper = URI(local.getValue("shotgunHelper").toString())

/** No plain HTTP, but for the hub: it only listens on a tailnet, where Tailscale encrypts everything. router/AndroidLink.kt sends nothing to it while there is no VPN. */
abstract class NetworkRules : DefaultTask() {
    @get:Input abstract val plainHttpTo: Property<String>
    @get:OutputDirectory abstract val res: DirectoryProperty

    @TaskAction fun write() = res.file("xml/network_security_config.xml").get().asFile.run {
        parentFile.mkdirs()
        writeText("""
            <?xml version="1.0" encoding="utf-8"?>
            <network-security-config>
                <base-config cleartextTrafficPermitted="false" />
                <domain-config cleartextTrafficPermitted="true">
                    <domain includeSubdomains="false">${plainHttpTo.get()}</domain>
                </domain-config>
            </network-security-config>
        """.trimIndent())
    }
}
androidComponents.onVariants { variant ->
    val rules = tasks.register<NetworkRules>("${variant.name}NetworkRules") { plainHttpTo.set(hub.host) }
    checkNotNull(variant.sources.res).addGeneratedSourceDirectory(rules, NetworkRules::res)
}

android {
    namespace = "com.espotek.shotgun"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.espotek.shotgun"
        // Android 14: the first that lets an app hand the assistant a recorded voice.
        minSdk = 34
        targetSdk = 36
        versionCode = 2
        versionName = "2.0"
        buildConfigField("String", "ANDROID_LINK_HUB", "\"$hub\"")
        buildConfigField("String", "HELPER", "\"$helper\"")
    }

    signingConfigs {
        create("owner") {
            storeFile = file(signing.getValue("storeFile"))
            storePassword = signing.getValue("storePassword").toString()
            keyAlias = signing.getValue("keyAlias").toString()
            keyPassword = signing.getValue("keyPassword").toString()
        }
    }
    buildTypes {
        debug { signingConfig = signingConfigs.getByName("owner") }
        release {
            signingConfig = signingConfigs.getByName("owner")
            isMinifyEnabled = false
        }
    }

    buildFeatures { aidl = true; buildConfig = true }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
    packaging { resources { excludes += setOf("META-INF/LICENSE*", "META-INF/NOTICE*", "META-INF/versions/**") } }
}

dependencies {
    implementation(project(":core"))
    // The car: AARE's parts. See aare/README.md.
    implementation(project(":aare"))
    implementation(libs.androidx.activity)
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.webkit)
    // For its media browser, which can search. Android's own can't.
    implementation(libs.androidx.media)
    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.okhttp)
    // Finds whole playlists on YouTube. See router/Playlists.kt.
    implementation(libs.newpipe.extractor)
    // Runs the one class that gives Gemini the driver's words with the rights adb has. See router/VoiceFeed.kt.
    implementation(libs.shizuku.api)
    implementation(libs.shizuku.provider)
    testImplementation(libs.junit)
}

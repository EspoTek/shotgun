pluginManagement { repositories { google(); mavenCentral(); gradlePluginPortal() } }
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
        // NewPipe's library is published there and nowhere else. Nothing but that comes from it.
        exclusiveContent {
            forRepository { maven("https://jitpack.io") }
            filter { includeGroup("com.github.TeamNewPipe"); includeGroup("com.github.teamnewpipe") }
        }
    }
}
rootProject.name = "Shotgun"
include(":app", ":core", ":aap", ":aare")

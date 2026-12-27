package net.prototux.aare.media

import android.content.ContentResolver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Process

/** Of AARE's file of this name only what says which pictures of another app may be read. */
object ArtLoader {
    /** Whether [uri], supplied by the app [owner], may be opened with this app's rights. */
    fun allowed(context: Context, uri: Uri, owner: String?): Boolean = when (uri.scheme) {
        "https" -> true
        ContentResolver.SCHEME_ANDROID_RESOURCE -> owner != null && uri.authority == owner
        ContentResolver.SCHEME_CONTENT -> owner != null && contentAllowed(context, uri, owner)
        else -> false
    }

    private fun contentAllowed(context: Context, uri: Uri, owner: String): Boolean {
        // an authority may carry a user id prefix ("10@com.example.provider")
        val authority = uri.authority?.substringAfterLast('@') ?: return false
        val info = context.packageManager.resolveContentProvider(authority, 0) ?: return false
        if (info.packageName == context.packageName) return false
        if (info.packageName == owner) return true
        // someone else's provider: only on an explicit grant, not on a permission we hold ourselves
        val perm = info.readPermission
        if (perm != null && context.checkSelfPermission(perm) == PackageManager.PERMISSION_GRANTED) return false
        return context.checkUriPermission(uri, Process.myPid(), Process.myUid(), Intent.FLAG_GRANT_READ_URI_PERMISSION) ==
            PackageManager.PERMISSION_GRANTED
    }
}

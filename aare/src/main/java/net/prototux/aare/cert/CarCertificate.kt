package net.prototux.aare.cert

import android.content.Context
import android.util.Base64
import androidx.core.content.edit
import net.prototux.aare.DiagLog
import net.prototux.aare.aap.PhoneIdentity
import java.io.File
import java.io.IOException
import java.security.KeyFactory
import java.security.PrivateKey
import java.security.cert.CertificateFactory
import java.security.cert.X509Certificate
import java.security.spec.PKCS8EncodedKeySpec
import java.util.Date
import java.util.concurrent.TimeUnit

/**
 * The certificate the phone shows the car. Cars such as the owner's take only one that Google issued: the one in its Android Auto app,
 * which anybody can get out of it and which runs out every few months. So it is fetched ([CertificateDownload] says where from, and
 * checks it), and again in time for the next.
 */
object CarCertificate {
    /** How long before it runs out it is fetched again, every day until there is a newer one. */
    private val AHEAD_MS = TimeUnit.DAYS.toMillis(45)
    private val DAY_MS = TimeUnit.DAYS.toMillis(1)

    /** When the owner has to hear of it: by then a newer one should have come. */
    private val LATE_MS = TimeUnit.DAYS.toMillis(14)

    /** Null until it has been fetched, for which a new phone needs internet once. */
    fun keptOrNull(context: Context): PhoneIdentity? {
        val file = File(context.filesDir, FILE)
        if (!file.exists()) return null
        val pem = file.readText()
        val at = pem.indexOf("-----BEGIN PRIVATE KEY-----")
        val chain = CertificateFactory.getInstance("X.509").generateCertificates(pem.substring(0, at).byteInputStream()).map { it as X509Certificate }
        return PhoneIdentity(chain.first(), key(pem.substring(at)), chain.drop(1))
    }

    /** Until when it is good; null while there is none. */
    fun goodUntil(context: Context): Date? = keptOrNull(context)?.certificate?.notAfter

    /** It has run out, or is about to and no newer one has come, or there is none. */
    fun isWanting(context: Context) = goodUntil(context).let { it == null || it.time - System.currentTimeMillis() < LATE_MS }

    /** Gets it, or a newer one, if it is time to. Blocks. A failure is only noted: there is the next day, and [isWanting] says when it matters. */
    fun refresh(context: Context) {
        val until = goodUntil(context)
        val times = context.getSharedPreferences("car", Context.MODE_PRIVATE)
        val now = System.currentTimeMillis()
        if (until != null && (until.time - now > AHEAD_MS || now - times.getLong(ASKED, 0) < DAY_MS)) return
        try {
            val new = CertificateDownload.fetch()
            times.edit { putLong(ASKED, now) }
            if (until != null && !CertificateDownload.notAfter(new.certPem).after(until)) return
            // Both in one file, so that there is never one without the other.
            val whole = File(context.filesDir, "$FILE.new")
            whole.writeText(new.certPem.trimEnd() + "\n" + new.keyPem)
            check(whole.renameTo(File(context.filesDir, FILE))) { "The new certificate can't be put in place" }
            DiagLog.add("certificate ${new.version}: good until ${goodUntil(context)}")
        } catch (e: IOException) {
            DiagLog.add("certificate: not fetched, $e")
        } catch (e: CertificateDownload.Invalid) {
            DiagLog.add("certificate: refused what was fetched, ${e.message}")
        }
    }

    private fun key(pem: String): PrivateKey =
        KeyFactory.getInstance("RSA").generatePrivate(PKCS8EncodedKeySpec(Base64.decode(pem.lines().filterNot { it.startsWith("-----") }.joinToString(""), Base64.DEFAULT)))

    private const val FILE = "car-certificate.pem"
    private const val ASKED = "certificate_asked"
}

package expo.modules.exactalarms

import android.app.AlarmManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Whether alarms may be on time. `expo-notifications` uses it, but doesn't tell. */
class ExactAlarmsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("ExactAlarms")

    Function("canSchedule") {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
        true
      } else {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        alarmManager.canScheduleExactAlarms()
      }
    }

    Function("openSettings") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        try {
          openAppPage(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM)
        } catch (_: ActivityNotFoundException) {
          // Some phones have no page for exact alarms.
          openAppPage(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
        }
      }
    }
  }

  private fun openAppPage(action: String) {
    val intent = Intent(action, Uri.parse("package:${context.packageName}"))
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    context.startActivity(intent)
  }
}

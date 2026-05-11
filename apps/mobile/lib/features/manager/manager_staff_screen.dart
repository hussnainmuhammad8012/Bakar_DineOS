/**
 * ManagerStaffScreen — Staff on shift, clock-in status, and roles.
 */
import 'package:flutter/material.dart';

class ManagerStaffScreen extends StatelessWidget {
  const ManagerStaffScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    final staff = [
      _StaffMember(name: 'Ahmed Khan', role: 'Cashier', status: 'on_shift', since: '08:00 AM'),
      _StaffMember(name: 'Fatima Ali', role: 'Waiter', status: 'on_shift', since: '09:00 AM'),
      _StaffMember(name: 'Bilal Raza', role: 'Kitchen', status: 'break', since: '10:30 AM'),
      _StaffMember(name: 'Sana Mir', role: 'Rider', status: 'off_duty', since: '—'),
    ];

    return Scaffold(
      appBar: AppBar(title: const Text('Staff On Shift')),
      body: ListView.builder(
        padding: const EdgeInsets.symmetric(vertical: 8),
        itemCount: staff.length,
        itemBuilder: (context, index) {
          final member = staff[index];
          return Card(
            margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            child: ListTile(
              leading: CircleAvatar(
                backgroundColor: _statusColor(member.status).withOpacity(0.12),
                child: Icon(Icons.person, color: _statusColor(member.status)),
              ),
              title: Text(member.name, style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w700)),
              subtitle: Text('${member.role} • Since ${member.since}'),
              trailing: Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: _statusColor(member.status).withOpacity(0.12),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  member.status.replaceAll('_', ' ').toUpperCase(),
                  style: TextStyle(
                    color: _statusColor(member.status),
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  Color _statusColor(String status) {
    switch (status) {
      case 'on_shift': return const Color(0xFF22C55E);
      case 'break': return const Color(0xFFF59E0B);
      case 'off_duty': return const Color(0xFF6C757D);
      default: return Colors.grey;
    }
  }
}

class _StaffMember {
  final String name;
  final String role;
  final String status;
  final String since;
  _StaffMember({required this.name, required this.role, required this.status, required this.since});
}

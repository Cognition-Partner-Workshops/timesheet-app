import React, { useMemo, useState } from 'react';
import {
  Box,
  Typography,
  Button,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  CircularProgress,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import apiClient from '../api/client';
import { getApiErrorMessage } from '../api/errors';
import {
  type Client,
  type CreateWorkEntryRequest,
  type UpdateWorkEntryRequest,
  type WorkEntry,
} from '../types/api';

type ClientOption = Pick<Client, 'id' | 'name'>;

type WorkEntryFormData = {
  clientId: number | '';
  hours: string;
  description: string;
  date: Date;
};

type WorkEntryFormDialogProps = {
  open: boolean;
  editingEntry: WorkEntry | null;
  clients: ClientOption[];
  onClose: () => void;
  onCreate: (entryData: CreateWorkEntryRequest) => Promise<unknown>;
  onUpdate: (id: number, entryData: UpdateWorkEntryRequest) => Promise<unknown>;
  onEntrySaved: () => void;
};

const getInitialFormData = (entry: WorkEntry | null): WorkEntryFormData => ({
  clientId: entry ? entry.client_id : '',
  hours: entry ? entry.hours.toString() : '',
  description: entry?.description || '',
  date: entry ? new Date(entry.date) : new Date(),
});

const WorkEntryFormDialog: React.FC<WorkEntryFormDialogProps> = ({
  open,
  editingEntry,
  clients,
  onClose,
  onCreate,
  onUpdate,
  onEntrySaved,
}) => {
  const [formData, setFormData] = useState<WorkEntryFormData>(() => getInitialFormData(editingEntry));
  const [error, setError] = useState('');

  const createMutation = useMutation({
    mutationFn: onCreate,
    onSuccess: () => {
      onEntrySaved();
      handleClose();
    },
    onError: (err: unknown) => {
      setError(getApiErrorMessage(err, 'Failed to create work entry'));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateWorkEntryRequest }) => onUpdate(id, data),
    onSuccess: () => {
      onEntrySaved();
      handleClose();
    },
    onError: (err: unknown) => {
      setError(getApiErrorMessage(err, 'Failed to update work entry'));
    },
  });

  const isPending = createMutation.isPending || updateMutation.isPending;
  const datePickerSlotProps = useMemo(() => ({
    textField: {
      fullWidth: true,
      margin: 'dense' as const,
      required: true,
      disabled: isPending,
    },
  }), [isPending]);

  const handleClose = () => {
    onClose();
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    if (!formData.clientId) {
      setError('Please select a client');
      return;
    }

    const hours = parseFloat(formData.hours);
    if (!hours || hours <= 0 || hours > 24) {
      setError('Hours must be between 0 and 24');
      return;
    }

    if (!formData.date) {
      setError('Please select a date');
      return;
    }

    const entryData = {
      clientId: formData.clientId,
      hours,
      description: formData.description || undefined,
      date: formData.date.toISOString().split('T')[0],
    };

    if (editingEntry) {
      updateMutation.mutate({
        id: editingEntry.id,
        data: entryData,
      });
    } else {
      createMutation.mutate(entryData);
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        {editingEntry ? 'Edit Work Entry' : 'Add New Work Entry'}
      </DialogTitle>
      <form onSubmit={handleSubmit}>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
              {error}
            </Alert>
          )}
          <FormControl fullWidth margin="dense" required>
            <InputLabel id="work-entry-client-label">Client</InputLabel>
            <Select<number | ''>
              labelId="work-entry-client-label"
              value={formData.clientId}
              label="Client"
              onChange={(event) => setFormData((prev) => ({
                ...prev,
                clientId: event.target.value === '' ? '' : Number(event.target.value),
              }))}
              disabled={isPending}
            >
              <MenuItem value="">Select a client</MenuItem>
              {clients.map((client) => (
                <MenuItem key={client.id} value={client.id}>
                  {client.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <TextField
            margin="dense"
            label="Hours"
            type="number"
            fullWidth
            required
            inputProps={{ min: 0.01, max: 24, step: 0.01 }}
            value={formData.hours}
            onChange={(event) => setFormData((prev) => ({ ...prev, hours: event.target.value }))}
            disabled={isPending}
          />

          <DatePicker
            label="Date"
            value={formData.date}
            onChange={(date) => date && setFormData((prev) => ({ ...prev, date }))}
            slotProps={datePickerSlotProps}
          />

          <TextField
            margin="dense"
            label="Description"
            fullWidth
            multiline
            rows={3}
            value={formData.description}
            onChange={(event) => setFormData((prev) => ({ ...prev, description: event.target.value }))}
            disabled={isPending}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose} disabled={isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={isPending}
          >
            {isPending ? (
              <CircularProgress size={24} />
            ) : (
              editingEntry ? 'Update' : 'Create'
            )}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};

const WorkEntriesPage: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<WorkEntry | null>(null);
  const [filterClientId, setFilterClientId] = useState<number | ''>('');
  const [error, setError] = useState('');

  const queryClient = useQueryClient();

  const { data: workEntriesData, isLoading: entriesLoading } = useQuery({
    queryKey: ['workEntries', filterClientId],
    queryFn: () => apiClient.getWorkEntries(filterClientId || undefined),
  });

  const { data: clientsData, isLoading: clientsLoading } = useQuery({
    queryKey: ['clients'],
    queryFn: () => apiClient.getClients(),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiClient.deleteWorkEntry(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workEntries'] });
    },
    onError: (err: unknown) => {
      setError(getApiErrorMessage(err, 'Failed to delete work entry'));
    },
  });

  const workEntries = workEntriesData?.workEntries || [];
  const clients = clientsData?.clients || [];

  const handleOpen = (entry?: WorkEntry) => {
    if (entry) {
      setEditingEntry(entry);
    } else {
      setEditingEntry(null);
    }
    setError('');
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    setEditingEntry(null);
    setError('');
  };

  const handleEntrySaved = () => {
    void queryClient.invalidateQueries({ queryKey: ['workEntries'] });
  };

  const handleDelete = (entry: WorkEntry) => {
    if (window.confirm(`Are you sure you want to delete this ${entry.hours} hour entry for ${entry.client_name}?`)) {
      deleteMutation.mutate(entry.id);
    }
  };

  if (entriesLoading || clientsLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <Box>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
          <Typography variant="h4">Work Entries</Typography>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => handleOpen()}>
            Add Work Entry
          </Button>
        </Box>

        {error && !open && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
            {error}
          </Alert>
        )}

        {clients.length === 0 ? (
          <Paper sx={{ p: 3, textAlign: 'center' }}>
            <Typography color="text.secondary" sx={{ mb: 2 }}>
              You need to create at least one client before adding work entries.
            </Typography>
            <Button variant="contained" href="/clients">
              Create Client
            </Button>
          </Paper>
        ) : (
          <Paper>
            <TextField
              select
              label="Filter by client"
              value={filterClientId}
              onChange={(event) => setFilterClientId(event.target.value === '' ? '' : Number(event.target.value))}
              sx={{ m: 2, minWidth: 220 }}
            >
              <MenuItem value="">All clients</MenuItem>
              {clients.map((client: { id: number; name: string }) => (
                <MenuItem key={client.id} value={client.id}>
                  {client.name}
                </MenuItem>
              ))}
            </TextField>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Client</TableCell>
                    <TableCell>Date</TableCell>
                    <TableCell>Hours</TableCell>
                    <TableCell>Description</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {workEntries.length > 0 ? (
                    workEntries.map((entry: WorkEntry) => (
                      <TableRow key={entry.id}>
                        <TableCell>
                          <Typography variant="subtitle1" fontWeight="medium">
                            {entry.client_name}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">
                            {new Date(entry.date).toLocaleDateString()}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Chip 
                            label={`${entry.hours} hours`} 
                            color="primary" 
                            variant="outlined" 
                          />
                        </TableCell>
                        <TableCell>
                          {entry.description ? (
                            <Typography variant="body2" color="text.secondary">
                              {entry.description}
                            </Typography>
                          ) : (
                            <Chip label="No description" size="small" variant="outlined" />
                          )}
                        </TableCell>
                        <TableCell align="right">
                          <IconButton
                            onClick={() => handleOpen(entry)}
                            color="primary"
                            size="small"
                          >
                            <EditIcon />
                          </IconButton>
                          <IconButton
                            onClick={() => handleDelete(entry)}
                            color="error"
                            size="small"
                          >
                            <DeleteIcon />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={5} align="center">
                        <Typography color="text.secondary" sx={{ py: 3 }}>
                          {filterClientId
                            ? 'No work entries for this client.'
                            : 'No work entries found. Add your first work entry to get started.'}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        )}

        {open && (
          <WorkEntryFormDialog
            open={open}
            editingEntry={editingEntry}
            clients={clients}
            onClose={handleClose}
            onCreate={(entryData) => apiClient.createWorkEntry(entryData)}
            onUpdate={(id, entryData) => apiClient.updateWorkEntry(id, entryData)}
            onEntrySaved={handleEntrySaved}
          />
        )}
      </Box>
    </LocalizationProvider>
  );
};

export default WorkEntriesPage;
